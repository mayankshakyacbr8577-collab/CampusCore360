// Document maintenance (Phase 4D): orphan sweep + stale-processing recovery.
//
// Safety invariants:
// - MongoDB Document records are authoritative — only IDs present in Mongo
//   are ever treated as valid; Python receives the full valid-ID list and
//   never decides orphanhood on its own.
// - Grace periods protect in-flight uploads/extraction/indexing.
// - Recovery uses the same atomic claim + processingToken mechanism as the
//   reprocess endpoint — concurrent triggers cannot duplicate a job.
// - Deleted documents can never be resurrected: every status write is
//   token-guarded and the pre-index eligibility check re-verifies existence.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const Document = require("../models/Document");
const { processDocumentSafe, PROCESSING_STALE_MS } = require("./documentProcessor");

const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(__dirname, "..", "uploads");
const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || "http://localhost:8000").replace(/\/$/, "");
const AI_INTERNAL_SECRET = process.env.AI_INTERNAL_SECRET || "";

// Orphaned files/dirs younger than this are left alone — covers the window
// between file creation and Mongo record commit, and active processing.
const ORPHAN_GRACE_MS = Number(process.env.DOC_ORPHAN_GRACE_MS || 60 * 60 * 1000);
// Max documents recovered per maintenance run — bounds load per trigger.
const RECOVERY_BATCH = Number(process.env.DOC_RECOVERY_BATCH || 20);
// Must stay <= the Python schema's valid_document_ids max_length (50000).
// If Mongo ever exceeds this, the Python sweep is SKIPPED entirely — never
// truncated or split into partial-allowlist requests (each sweep treats
// missing IDs as orphans, so batching could delete valid documents).
// Clamped: invalid/NaN/non-positive env values fall back to 50000, and any
// configured value is capped at 50000 so Node can never exceed the schema.
const _envSweepMax = Number(process.env.DOC_SWEEP_MAX_IDS);
const PYTHON_SWEEP_MAX_IDS =
  Number.isInteger(_envSweepMax) && _envSweepMax > 0
    ? Math.min(_envSweepMax, 50000)
    : 50000;

// ---- H2: stale processing recovery ----

const claimStaleDocument = async (documentId, staleBefore) => {
  const processingToken = crypto.randomUUID();
  return Document.findOneAndUpdate(
    {
      _id: documentId,
      status: "processing",
      $or: [
        { processingHeartbeatAt: { $lt: staleBefore } },
        { processingHeartbeatAt: null },
      ],
    },
    {
      error: "",
      processingToken,
      processingHeartbeatAt: new Date(),
    },
    { new: true }
  );
};

const recoverStaleProcessing = async () => {
  const staleBefore = new Date(Date.now() - PROCESSING_STALE_MS);

  const candidates = await Document.find({
    status: "processing",
    $or: [
      { processingHeartbeatAt: { $lt: staleBefore } },
      { processingHeartbeatAt: null },
    ],
  })
    .limit(RECOVERY_BATCH)
    .lean();

  const recovered = [];
  for (const candidate of candidates) {
    // Atomic re-claim: heartbeat may have refreshed since the query, or a
    // concurrent maintenance run may have already claimed it.
    const claimed = await claimStaleDocument(candidate._id, staleBefore);
    if (!claimed) continue;
    const token = claimed.processingToken;
    processDocumentSafe(claimed, token);
    recovered.push(claimed._id.toString());
  }

  return { candidates: candidates.length, recovered };
};

// ---- H1: orphan sweep (Node files + Python store) ----

const sweepStorageOrphans = async () => {
  // MongoDB is authoritative: collect ALL document IDs + referenced files.
  const docs = await Document.find({}, { _id: 1, storagePath: 1 }).lean();
  const validIds = docs.map((d) => d._id.toString());
  const referencedFiles = new Set(
    docs.map((d) => path.basename(d.storagePath || "")).filter(Boolean)
  );

  // --- Node-side uploaded PDFs ---
  const fileStats = { scanned: 0, removed: 0, skipped_fresh: 0, missing: 0 };
  const cutoff = Date.now() - ORPHAN_GRACE_MS;
  let entries = [];
  try {
    entries = await fs.promises.readdir(UPLOAD_DIR);
  } catch {
    entries = [];
  }

  for (const name of entries) {
    if (!name.endsWith(".pdf")) continue;
    fileStats.scanned += 1;
    if (referencedFiles.has(name)) continue;

    const filePath = path.join(UPLOAD_DIR, name);
    const stat = await fs.promises.stat(filePath).catch(() => null);
    if (!stat) {
      fileStats.missing += 1;
      continue;
    }
    if (stat.mtimeMs > cutoff) {
      fileStats.skipped_fresh += 1;
      continue;
    }
    const removed = await fs.promises.unlink(filePath).then(() => true).catch(() => false);
    if (removed) fileStats.removed += 1;
  }

  // --- Python-side document stores (authoritative allowlist) ---
  const pythonStats = { scanned: 0, removed: 0, skipped_recent: 0, error: null };
  if (validIds.length > PYTHON_SWEEP_MAX_IDS) {
    // Fail safe: skip the Python sweep entirely rather than risk a partial
    // allowlist. Node-side file cleanup above is unaffected.
    pythonStats.error = null;
    pythonStats.skipped_reason = `allowlist_too_large (${validIds.length} > ${PYTHON_SWEEP_MAX_IDS})`;
    console.error(
      `Python document sweep skipped: ${validIds.length} valid IDs exceeds limit ${PYTHON_SWEEP_MAX_IDS}`
    );
    return { files: fileStats, python: pythonStats };
  }
  try {
    const response = await fetch(`${AI_SERVICE_URL}/api/ai/documents/sweep`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-AI-Internal-Key": AI_INTERNAL_SECRET,
      },
      body: JSON.stringify({
        valid_document_ids: validIds,
        older_than_seconds: Math.floor(ORPHAN_GRACE_MS / 1000),
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (response.ok) {
      Object.assign(pythonStats, await response.json());
    } else {
      pythonStats.error = `upstream status ${response.status}`;
    }
  } catch (error) {
    pythonStats.error = "ai service unreachable";
    console.error("Python document sweep failed:", error.message);
  }

  return { files: fileStats, python: pythonStats };
};

const runMaintenance = async () => {
  const recovery = await recoverStaleProcessing();
  const sweep = await sweepStorageOrphans();
  return { recovery, sweep };
};

module.exports = {
  runMaintenance,
  recoverStaleProcessing,
  sweepStorageOrphans,
  ORPHAN_GRACE_MS,
  RECOVERY_BATCH,
  PYTHON_SWEEP_MAX_IDS,
};
