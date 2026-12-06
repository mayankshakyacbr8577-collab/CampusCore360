const mongoose = require("mongoose");

// Persistent per-student alert state — prevents notification spam and
// tracks resolution. One doc per (student, course, kind, ref).
// kind: 'attendance' | 'marks'; ref: examination id for marks, '' for attendance.
const studentAlertSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
    kind: { type: String, enum: ["attendance", "marks"], required: true },
    ref: { type: String, default: "" },
    active: { type: Boolean, default: false },
    lastValue: { type: Number, default: null }, // attendance % or result %
    lastBand: { type: Number, default: null }, // pct at last notification
  },
  { timestamps: true }
);

studentAlertSchema.index(
  { student: 1, course: 1, kind: 1, ref: 1 },
  { unique: true }
);

module.exports = mongoose.model("StudentAlert", studentAlertSchema);
