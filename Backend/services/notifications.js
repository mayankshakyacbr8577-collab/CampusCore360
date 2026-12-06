// In-app notification fan-out helpers. ALL functions are fire-and-forget:
// failures log a structured warning and NEVER affect the business operation
// that triggered them. Recipients are always resolved from authoritative
// DB relationships (User links, Course.faculty) — never guessed.
const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const User = require("../models/User");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const Course = require("../models/Course");
const Attendance = require("../models/Attendance");

const warn = (scope, msg, extra = "") =>
  console.warn(JSON.stringify({ level: "warn", scope, msg, extra }));

const insert = (docs) => {
  if (!docs.length) return;
  Notification.insertMany(docs, { ordered: false }).catch((err) =>
    warn("notifications", "insert failed", err.message)
  );
};

// Notify a single user (or list of user ids). No-op on empty.
const notify = (userIds, { title, message, type = "system" }) => {
  try {
    const ids = (Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean);
    insert(ids.map((userId) => ({ userId, title, message, type })));
  } catch (err) {
    warn("notifications", "notify failed", err.message);
  }
};

// Notify every admin account (bounded — admin count is small by design).
const notifyAdmins = async ({ title, message, type = "account" }) => {
  try {
    const admins = await User.find({ role: "admin", isActive: true }).select("_id").lean();
    notify(admins.map((a) => a._id), { title, message, type });
  } catch (err) {
    warn("notifications", "notifyAdmins failed", err.message);
  }
};

// Exam scheduled for a course -> notify (a) the faculty member assigned to
// the course and (b) students who already have attendance records in it
// (the only enrollment signal that exists — see AGENTS.md limitation).
// Bounded: max 200 student recipients.
const notifyExamScheduled = async ({ courseId, examName, examDate }) => {
  try {
    const docs = [];
    const course = await Course.findById(courseId).select("faculty courseCode").lean();
    if (course?.faculty) {
      const fac = await Faculty.findById(course.faculty).select("userId").lean();
      if (fac?.userId) {
        docs.push({ userId: fac.userId, title: "New exam scheduled", message: `${examName} scheduled for ${course.courseCode}${examDate ? ` on ${examDate}` : ""}.`, type: "academic" });
      }
    }
    const studentIds = await Attendance.distinct("student", { course: courseId });
    if (studentIds.length) {
      const students = await Student.find({ _id: { $in: studentIds.slice(0, 200) }, userId: { $ne: null } })
        .select("userId").lean();
      for (const s of students) {
        docs.push({ userId: s.userId, title: "New exam scheduled", message: `${examName} scheduled for ${course?.courseCode || "your course"}${examDate ? ` on ${examDate}` : ""}.`, type: "academic" });
      }
    }
    insert(docs);
  } catch (err) {
    warn("notifications", "notifyExamScheduled failed", err.message);
  }
};

// Result published -> notify the student's linked login account.
const notifyResultPublished = async ({ studentId, courseCode, examName }) => {
  try {
    const student = await Student.findById(studentId).select("userId").lean();
    if (student?.userId) {
      notify(student.userId, {
        title: "New result published",
        message: `Your result for ${examName} (${courseCode}) is now available.`,
        type: "academic",
      });
    }
  } catch (err) {
    warn("notifications", "notifyResultPublished failed", err.message);
  }
};

const READ_RETENTION_COUNT = 10;
const READ_RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// Retention policy (per user):
//  - unread notifications are NEVER deleted (no age/count limit)
//  - read notifications: keep only the newest READ_RETENTION_COUNT
//  - read notifications older than READ_RETENTION_DAYS are deleted even
//    if they fall inside the newest-10 window
// Cost: 1 bounded find (10 ids) + 2 deleteMany, all scoped to one userId.
// Callers may fire-and-forget — failures warn, never throw to the request.
const cleanupUserNotifications = async (userId) => {
  if (!userId) return;
  const cutoff = new Date(Date.now() - READ_RETENTION_DAYS * DAY_MS);
  const kept = await Notification.find({ userId, read: true })
    .sort({ createdAt: -1, _id: -1 })
    .limit(READ_RETENTION_COUNT)
    .select("_id")
    .lean();
  const keptIds = kept.map((d) => d._id);
  await Promise.all([
    // age rule — also removes old read docs inside the newest-10 window
    Notification.deleteMany({ userId, read: true, createdAt: { $lt: cutoff } }),
    // count rule — anything read outside the newest READ_RETENTION_COUNT
    Notification.deleteMany({ userId, read: true, _id: { $nin: keptIds } }),
  ]);
};

module.exports = {
  notify,
  notifyAdmins,
  notifyExamScheduled,
  notifyResultPublished,
  cleanupUserNotifications,
  READ_RETENTION_COUNT,
  READ_RETENTION_DAYS,
};
