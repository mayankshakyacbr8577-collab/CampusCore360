const mongoose = require("mongoose");

// FR-10 audit log — append-only record of administrative write operations.
// metadata is an explicit per-action allowlist assembled by callers;
// activityLog additionally strips sensitive keys as a second layer.
const activitySchema = new mongoose.Schema(
  {
    actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    actorName: { type: String, default: "" }, // display snapshot; role is authoritative
    actorRole: { type: String, required: true },
    action: { type: String, required: true }, // e.g. "student.create"
    entityType: { type: String, default: "" }, // Student|Faculty|User|Department|...
    entityId: { type: String, default: "" }, // record _id as string (cast-safe)
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activitySchema.index({ createdAt: -1 });

module.exports = mongoose.model("Activity", activitySchema);
