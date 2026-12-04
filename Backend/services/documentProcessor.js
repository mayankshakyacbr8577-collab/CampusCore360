// Document processing bridge (Phase 4B1): Node -> Python AI service.
//
// Node owns JWT/RBAC and the Document record. This module reads the stored
// PDF, forwards it to the internal Python extraction endpoint (shared-secret
// header — never exposed to the browser), and updates the Document status:
//   - extraction success  -> stays "processing" (awaiting 4B2 indexing)
//   - empty/scanned/corrupt/failed -> "failed" with a user-safe error
//   - transport/5xx errors -> stays "processing" (retryable, logged)

const fs = require("fs");
const path = require("path");
const Document = require("../models/Document");

const UPLOAD_DIR = path.join(__dirname, "..", "uploads");
const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || "http://localhost:8000").replace(/\/$/, "");
const AI_INTERNAL_SECRET = process.env.AI_INTERNAL_SECRET || "";
const DOC_TIMEOUT_MS = Number(process.env.AI_DOC_TIMEOUT_MS || 60000);

// Map Python extraction status -> Document update.
const STATUS_MAP = {
  extracted: { status: "processing", error: "" },
  empty: { status: "failed", error: "PDF contains no pages." },
  scanned: {
    status: "failed",
    error: "No extractable text — scanned/image-only PDFs are not supported (no OCR).",
  },
  failed: { status: "failed", error: "PDF could not be processed." },
};

const processDocument = async (document) => {
  const filePath = path.join(UPLOAD_DIR, path.basename(document.storagePath));

  if (!fs.existsSync(filePath)) {
    await Document.updateOne(
      { _id: document._id },
      { status: "failed", error: "Uploaded file is missing from storage." }
    );
    return;
  }

  const pdfBuffer = await fs.promises.readFile(filePath);
  const pdfBase64 = pdfBuffer.toString("base64");

  let aiResponse;
  try {
    aiResponse = await fetch(`${AI_SERVICE_URL}/api/ai/documents/process`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-AI-Internal-Key": AI_INTERNAL_SECRET,
      },
      body: JSON.stringify({
        document_id: document._id.toString(),
        filename: document.originalName,
        visibility: document.visibility,
        owner_id: document.uploadedBy ? document.uploadedBy.toString() : "",
        pdf_base64: pdfBase64,
      }),
      signal: AbortSignal.timeout(DOC_TIMEOUT_MS),
    });
  } catch (error) {
    // Transport failure — leave status "processing" so it can be retried later.
    console.error(
      `Document ${document._id} processing unreachable:`,
      error.message
    );
    return;
  }

  const data = await aiResponse.json().catch(() => ({}));

  if (!aiResponse.ok) {
    console.error(
      `Document ${document._id} processing error ${aiResponse.status}:`,
      data.detail || data.message || "unknown"
    );
    // Upstream 4xx = bad request (our payload) — treat as failed; 5xx = retryable.
    if (aiResponse.status >= 400 && aiResponse.status < 500) {
      await Document.updateOne(
        { _id: document._id },
        { status: "failed", error: data.detail || "Document processing failed." }
      );
    }
    return;
  }

  const mapped = STATUS_MAP[data.status] || {
    status: "failed",
    error: data.error || "Document processing failed.",
  };

  await Document.updateOne(
    { _id: document._id },
    {
      status: mapped.status,
      error: mapped.error || data.error || "",
      pageCount: data.page_count ?? document.pageCount,
      // chunkCount is populated by the embedding stage (Phase 4B2)
    }
  );
};

// Fire-and-forget wrapper — never blocks the upload response, never throws.
const processDocumentSafe = (document) => {
  processDocument(document).catch(async (error) => {
    console.error(`Document ${document._id} processing crashed:`, error.message);
    await Document.updateOne(
      { _id: document._id },
      { status: "failed", error: "Document processing failed unexpectedly." }
    ).catch(() => {});
  });
};

module.exports = { processDocument, processDocumentSafe };
