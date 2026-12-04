const mongoose = require("mongoose");

// Tombstones for deleted documents (Phase 4B2).
// When a Document is deleted, its ID is recorded here so the AI retrieval
// pipeline can exclude it even if the Python-side store delete failed
// (e.g. AI service was temporarily unreachable). MongoDB remains the
// authoritative record — tombstones only feed the revoked-ID denylist.
const documentTombstoneSchema = new mongoose.Schema(
  {
    documentId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

module.exports = mongoose.model("DocumentTombstone", documentTombstoneSchema);
