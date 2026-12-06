const mongoose = require("mongoose");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const Course = require("../models/Course");

const isValidObjectId = (v) => mongoose.Types.ObjectId.isValid(v);
// "All Courses" (any case/whitespace) means NO course filter — normalize
// before ObjectId validation so it is never treated as an invalid ID.
const normalizeCourseParam = (v) =>
  v != null && String(v).trim().toLowerCase() === "all courses" ? undefined : v;

// Resolve the Student academic record linked to the logged-in user.
// Primary: Student.userId === user._id. Fallback: matching email (legacy data).
const getLinkedStudent = async (user) => {
  if (!user) return null;

  let student = await Student.findOne({ userId: user._id });

  if (!student && user.email) {
    student = await Student.findOne({ email: user.email.toLowerCase() });
    // Lazy migration: persist the link so future lookups use userId
    if (student && !student.userId) {
      student.userId = user._id;
      await student.save();
    }
  }

  return student;
};

// Resolve the Faculty record linked to the logged-in user.
const getLinkedFaculty = async (user) => {
  if (!user) return null;

  let faculty = await Faculty.findOne({ userId: user._id });

  if (!faculty && user.email) {
    faculty = await Faculty.findOne({ email: user.email.toLowerCase() });
    if (faculty && !faculty.userId) {
      faculty.userId = user._id;
      await faculty.save();
    }
  }

  return faculty;
};

// Course IDs assigned to the logged-in faculty user (via Course.faculty ref)
const getFacultyCourseIds = async (user) => {
  const faculty = await getLinkedFaculty(user);
  if (!faculty) return [];

  const courses = await Course.find({ faculty: faculty._id }).select("_id");
  return courses.map((c) => c._id.toString());
};

// Check whether a courseId belongs to the faculty user's assigned courses.
// Admin always passes.
const facultyOwnsCourse = async (user, courseId) => {
  if (!courseId) return false;
  if (user.role === "admin") return true;
  if (user.role !== "faculty") return false;

  const ids = await getFacultyCourseIds(user);
  return ids.includes(courseId.toString());
};

// Auto-link a Student/Faculty record to a User account by email after creation
const linkUserByEmail = async (Model, doc) => {
  try {
    const User = require("../models/User");
    const user = await User.findOne({ email: doc.email?.toLowerCase() });
    if (user && !doc.userId) {
      doc.userId = user._id;
      await doc.save();
    }
  } catch (e) {
    // Linking is best-effort; never block record creation
  }
  return doc;
};

module.exports = {
  getLinkedStudent,
  getLinkedFaculty,
  getFacultyCourseIds,
  facultyOwnsCourse,
  linkUserByEmail,
  isValidObjectId,
  normalizeCourseParam,
};
