const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 6,
    },

    role: {
      type: String,
      enum: ["admin", "faculty", "student"],
      default: "student",
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    // Bumped on every password change/reset; JWTs carry it as `tv` and are
    // rejected when stale (auth middleware).
    tokenVersion: {
      type: Number,
      default: 0,
    },

    // When true, the user may only reach the password-change allowlist
    // endpoints until they set a new password.
    mustChangePassword: {
      type: Boolean,
      default: false,
    },

    // One-to-one claim record: which academic record this login is bound to.
    // kind is a logical role tag, NOT a Mongoose model name (no populate).
    linkedRecord: {
      kind: {
        type: String,
        enum: ["student", "faculty", null],
        default: null,
      },
      id: {
        type: mongoose.Schema.Types.ObjectId,
        default: null,
      },
    },

    // Fencing token for admin status-changing operations (standalone
    // MongoDB compensation protocol). Null when no operation is in flight.
    statusLockToken: {
      type: String,
      default: null,
    },

    phone: {
      type: String,
      default: "",
      trim: true,
    },

    department: {
      type: String,
      default: "",
      trim: true,
    },

    avatar: {
      type: String,
      default: "",
    },

    preferences: {
      theme: { type: String, enum: ["light", "dark", "system"], default: "light" },
      notifications: { type: Boolean, default: true },
      emailAlerts: { type: Boolean, default: true },
      twoFactorAuth: { type: Boolean, default: false },
      sessionTimeout: { type: String, default: "30" },
      dateFormat: { type: String, enum: ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"], default: "DD/MM/YYYY" },
      timeFormat: { type: String, enum: ["24-hour", "12-hour"], default: "24-hour" },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);