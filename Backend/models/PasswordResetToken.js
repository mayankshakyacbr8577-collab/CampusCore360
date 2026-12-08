const mongoose = require("mongoose");

// Password-reset tokens. Only the SHA-256 hash of the emailed token is
// stored — the raw token exists only in the email link (and the dev-only
// console fallback when SMTP is not configured).
const passwordResetTokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },

    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },

    // Set when the token is consumed (single use) or superseded by a newer
    // request for the same user.
    usedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "password_reset_tokens",
  }
);

module.exports = mongoose.model(
  "PasswordResetToken",
  passwordResetTokenSchema
);
