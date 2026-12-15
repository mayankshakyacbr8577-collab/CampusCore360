const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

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

    // Links this academic record to a login account (User.role = 'student')
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    phone: {
      type: String,
      trim: true,
    },

    course: {
      type: String,
      required: true,
      trim: true,
    },

    // Course catalog enrollment — refs to Course docs. The legacy
    // free-text `course` field above is kept for backward compatibility.
    enrolledCourses: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Course" }],
      default: [],
    },

    year: {
      type: Number,
      required: true,
    },

    department: {
      type: String,
      trim: true,
    },

    attendance: {
      type: Number,
      default: 0,
    },

    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },
  },
  {
    timestamps: true,
    // autoIndex:false is INTENTIONAL and PERMANENT for this model.
    // ALL future index additions, removals, or modifications for the
    // students collection require explicit reviewed migration scripts
    // (see scripts/migrate-userid-indexes.js for the pattern). Do NOT
    // rely on Mongoose autoIndex — it is disabled to prevent startup
    // races and conflicts with audited index state. The current
    // migration script handles ONLY the userId_unique_link index; it
    // does not manage any other indexes for this collection.
    autoIndex: false,
  }
);

// One-to-one enforcement: at most one Student may point at a given User.
// Partial filter keeps null/missing userId values legal for unlinked records.
studentSchema.index(
  { userId: 1 },
  {
    name: "userId_unique_link",
    unique: true,
    partialFilterExpression: { userId: { $type: "objectId" } },
  }
);

module.exports = mongoose.model("Student", studentSchema);