const mongoose = require("mongoose");

// Singleton document storing institution-level settings
const systemSettingsSchema = new mongoose.Schema(
  {
    institutionName: { type: String, default: "CampusCore360" },
    institutionCode: { type: String, default: "CC360" },
    address: { type: String, default: "" },
    contactEmail: { type: String, default: "", lowercase: true, trim: true },
    contactPhone: { type: String, default: "" },
    academicYear: { type: String, default: "" },
    timezone: { type: String, default: "Asia/Kolkata" },
    language: { type: String, default: "English" },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("SystemSettings", systemSettingsSchema);
