const mongoose = require("mongoose");

// Uploaded documents for the AI Knowledge Hub (Phase 4).
// storagePath is an internal server-side filename — NEVER exposed via API.
const documentSchema = new mongoose.Schema(
  {
    // Server-generated safe filename stored inside Backend/uploads/
    fileName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    // Original client filename (display only, sanitized)
    originalName: {
      type: String,
      required: true,
      trim: true,
    },

    mimeType: {
      type: String,
      default: "application/pdf",
    },

    sizeBytes: {
      type: Number,
      required: true,
      min: 0,
    },

    // Internal storage path relative to Backend/uploads — never sent to clients
    storagePath: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ["processing", "ready", "failed"],
      default: "ready",
    },

    error: {
      type: String,
      default: "",
    },

    // institution = all roles; staff = admin+faculty; private = uploader+admin
    visibility: {
      type: String,
      enum: ["institution", "staff", "private"],
      default: "institution",
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Processing lock (Phase 4B2): token + heartbeat prove the pipeline
    // holding this document is still alive. Only the token holder may mark
    // the document ready/failed; a job is "stuck" only when its heartbeat
    // goes stale — a legitimately long job is never duplicated.
    processingToken: {
      type: String,
      default: null,
    },
    processingHeartbeatAt: {
      type: Date,
      default: null,
    },

    // Populated by the RAG indexing pipeline (Phase 4B)
    pageCount: {
      type: Number,
      default: null,
    },
    chunkCount: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Document", documentSchema);
