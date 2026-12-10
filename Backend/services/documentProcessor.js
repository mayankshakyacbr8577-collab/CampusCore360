// Document processing bridge (Phase 4B1/4B2): Node -> Python AI service.
//
// Pipeline per document: extract pages -> chunk+embed (index) -> ready.
// Node owns JWT/RBAC and the Document record; this module forwards the
// stored PDF to the internal Python endpoints (shared-secret header —
// never exposed to the browser) and maps results onto Document status.
//
// Processing lock: every pipeline run holds a unique processingToken and
// refreshes processingHeartbeatAt on an interval. Only the token holder may
// write final status (ready/failed). A job is considered stuck ONLY when
// its heartbeat goes stale — a legitimately long-running job keeps
// heartbeating and can never be duplicated by a reprocess request.
// MongoDB status is authoritative — Python meta status is informational.

const fs = require("fs");
const path = require("path");
const Document = require("../models/Document");

const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(__dirname, "..", "uploads");
const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || "http://localhost:8000").replace(/\/$/, "");
const AI_INTERNAL_SECRET = process.env.AI_INTERNAL_SECRET || "";
const DOC_TIMEOUT_MS = Number(process.env.AI_DOC_TIMEOUT_MS || 120000);

// Heartbeat keeps the lock alive while work is genuinely in progress.
const HEARTBEAT_MS = 30 * 1000;
// A processing job with no heartbeat for this long is presumed dead and
// becomes eligible for reprocess (recovery path for stuck jobs).
const PROCESSING_STALE_MS = 2 * 60 * 1000;

const aiPost = async (endpoint, body) => {
  const response = await fetch(`${AI_SERVICE_URL}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-AI-Internal-Key": AI_INTERNAL_SECRET,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(DOC_TIMEOUT_MS),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
};

// Best-effort status marker so a stale index stops being retrievable
// immediately when (re)processing begins.
const markProcessing = async (documentId) => {
  try {
    await aiPost("/api/ai/documents/status", {
      document_id: documentId,
      status: "processing",
    });
  } catch {
    // Non-fatal — extraction will overwrite meta anyway
  }
};

// Status writes are token-guarded: only the pipeline holding the current
// processingToken may transition the document. A deleted document matches
// nothing, so it can never be resurrected to ready/failed.
const setStatus = (documentId, token, update) =>
  Document.updateOne(
    { _id: documentId, processingToken: token },
    update
  );

const processDocument = async (document, token) => {
  const documentId = document._id.toString();
  const filePath = path.join(UPLOAD_DIR, path.basename(document.storagePath));

  // Heartbeat: proves this pipeline is alive so reprocess can't duplicate it.
  const heartbeat = setInterval(() => {
    Document.updateOne(
      { _id: document._id, processingToken: token, status: "processing" },
      { processingHeartbeatAt: new Date() }
    ).catch(() => {});
  }, HEARTBEAT_MS);
  heartbeat.unref?.();

  try {
    if (!fs.existsSync(filePath)) {
      await setStatus(documentId, token, {
        status: "failed",
        error: "Uploaded file is missing from storage.",
      });
      return;
    }

    await markProcessing(documentId);

    const pdfBuffer = await fs.promises.readFile(filePath);

    // ---- Stage 1: text extraction ----
    let extract;
    try {
      extract = await aiPost("/api/ai/documents/process", {
        document_id: documentId,
        filename: document.originalName,
        visibility: document.visibility,
        owner_id: document.uploadedBy ? document.uploadedBy.toString() : "",
        pdf_base64: pdfBuffer.toString("base64"),
      });
    } catch (error) {
      console.error(`Document ${documentId} extraction unreachable:`, error.message);
      return; // stays "processing" — heartbeat stops -> recoverable
    }

    if (!extract.ok) {
      console.error(
        `Document ${documentId} extraction error ${extract.status}:`,
        extract.data.detail || extract.data.message || "unknown"
      );
      if (extract.status >= 400 && extract.status < 500) {
        await setStatus(documentId, token, {
          status: "failed",
          error: extract.data.detail || "Document processing failed.",
        });
      }
      return; // 5xx stays "processing"
    }

    const ex = extract.data;

    if (ex.status !== "extracted") {
      const messages = {
        empty: "PDF contains no pages.",
        scanned:
          "No extractable text — scanned/image-only PDFs are not supported (no OCR).",
        failed: "PDF could not be processed.",
      };
      await setStatus(documentId, token, {
        status: "failed",
        error: ex.error || messages[ex.status] || "Document processing failed.",
        pageCount: ex.page_count ?? 0,
      });
      return;
    }

    // ---- Stage 2: chunk + embed (index) ----
    // Re-check the document still exists, is still processing, AND this
    // pipeline still holds the lock — it may have been deleted or its lock
    // stolen (post-stale recovery) while extraction was running.
    const stillEligible = await Document.exists({
      _id: document._id,
      status: "processing",
      processingToken: token,
    });
    if (!stillEligible) {
      // Two cases: (a) document deleted mid-processing — remove artifacts
      // extraction just wrote so they cannot orphan; (b) lock lost to a
      // recovery claim — the new owner re-runs extraction anyway, so leave
      // the store alone.
      const docStillExists = await Document.exists({ _id: document._id });
      if (!docStillExists) {
        try {
          await aiPost("/api/ai/documents/delete", { document_id: documentId });
        } catch {
          // Best-effort — the orphan sweep will catch leftovers
        }
      }
      return;
    }

    let index;
    try {
      index = await aiPost("/api/ai/documents/index", {
        document_id: documentId,
      });
    } catch (error) {
      console.error(`Document ${documentId} indexing unreachable:`, error.message);
      return; // stays "processing" — retryable via reprocess
    }

    if (!index.ok) {
      console.error(
        `Document ${documentId} indexing error ${index.status}:`,
        index.data.detail || index.data.message || "unknown"
      );
      if (index.status >= 400 && index.status < 500) {
        await setStatus(documentId, token, {
          status: "failed",
          error: index.data.detail || "Document indexing failed.",
        });
      }
      return;
    }

    // Post-index check: the document may have been deleted while the index
    // request was in flight. If so, remove the artifacts indexing just
    // wrote and stop — a deleted document must never reach "ready".
    // If the doc still exists but lost its token to a recovery claim, the
    // setStatus calls below are token-guarded and simply no-op.
    const docStillExists = await Document.exists({ _id: document._id });
    if (!docStillExists) {
      try {
        await aiPost("/api/ai/documents/delete", { document_id: documentId });
      } catch {
        // Best-effort — the orphan sweep will catch leftovers
      }
      return;
    }

    if (index.data.status === "indexed") {
      await setStatus(documentId, token, {
        status: "ready",
        error: "",
        pageCount: ex.page_count ?? document.pageCount,
        chunkCount: index.data.chunk_count ?? 0,
        processingToken: null,
        processingHeartbeatAt: null,
      });
    } else {
      await setStatus(documentId, token, {
        status: "failed",
        error: index.data.error || "Document indexing failed.",
        pageCount: ex.page_count ?? document.pageCount,
        processingToken: null,
        processingHeartbeatAt: null,
      });
    }
  } finally {
    clearInterval(heartbeat);
  }
};

// Fire-and-forget wrapper — never blocks the upload response, never throws.
const processDocumentSafe = (document, token) => {
  processDocument(document, token).catch(async (error) => {
    console.error(`Document ${document._id} processing crashed:`, error.message);
    await setStatus(document._id.toString(), token, {
      status: "failed",
      error: "Document processing failed unexpectedly.",
      processingToken: null,
      processingHeartbeatAt: null,
    }).catch(() => {});
  });
};

module.exports = {
  processDocument,
  processDocumentSafe,
  markProcessing,
  PROCESSING_STALE_MS,
  HEARTBEAT_MS,
};
