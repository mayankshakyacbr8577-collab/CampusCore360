// Permission-scoped ERP context builder for Campus AI (Phase 3A — student only).
//
// RULES:
// - All data access happens HERE, server-side, after JWT auth (req.user).
// - Student identity is resolved via getLinkedStudent() — never from client input.
// - Only the authenticated student's OWN records are ever queried.
// - Output is a bounded JSON string injected into the Gemini prompt.
// - Gemini never touches MongoDB directly.

const Student = require("../models/Student");
const Attendance = require("../models/Attendance");
const Result = require("../models/Result");
const Examination = require("../models/Examination");
const { getLinkedStudent } = require("../utils/roleAccess");

// Hard cap on serialized context sent to the AI service (~2k tokens).
const MAX_CONTEXT_CHARS = 8000;

const INTENT_PATTERNS = [
  {
    intent: "attendance",
    pattern: /\b(attendance|attend|present|absent|absenteeism|classes|lectures|missed|on time)\b/i,
  },
  {
    intent: "results",
    pattern: /\b(results?|marks?|grades?|scores?|sgpa|cgpa|performance|transcript|fail|passed?)\b/i,
  },
  {
    intent: "exams",
    pattern: /\b(exams?|examinations?|tests?|quizzes|mid-?terms?|finals?|upcoming|schedule|venue|hall ticket)\b/i,
  },
];

// Classify the user's question into data intents. Returns array; "general"
// means no ERP record slice is needed.
const detectIntents = (message) => {
  const intents = INTENT_PATTERNS.filter((p) => p.pattern.test(message)).map(
    (p) => p.intent
  );
  return intents.length ? [...new Set(intents)] : ["general"];
};

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// Per-course attendance aggregates via Mongo aggregation (no raw record dump).
const buildAttendanceSlice = async (studentId) => {
  const perCourse = await Attendance.aggregate([
    { $match: { student: studentId } },
    {
      $group: {
        _id: "$course",
        total: { $sum: 1 },
        present: { $sum: { $cond: [{ $eq: ["$status", "Present"] }, 1, 0] } },
      },
    },
    {
      $lookup: {
        from: "courses",
        localField: "_id",
        foreignField: "_id",
        as: "course",
      },
    },
    { $unwind: { path: "$course", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        courseId: "$_id",
        courseCode: "$course.courseCode",
        courseName: "$course.name",
        total: 1,
        present: 1,
        absent: { $subtract: ["$total", "$present"] },
        percentage: {
          $cond: [
            { $gt: ["$total", 0] },
            { $round: [{ $multiply: [{ $divide: ["$present", "$total"] }, 100] }, 1] },
            0,
          ],
        },
      },
    },
    { $sort: { percentage: 1 } },
  ]);

  const totalRecords = perCourse.reduce((s, c) => s + c.total, 0);
  const totalPresent = perCourse.reduce((s, c) => s + c.present, 0);

  // Most recent absences (bounded) so the AI can answer "when was I last absent".
  const recentAbsences = await Attendance.find({
    student: studentId,
    status: "Absent",
  })
    .populate("course", "courseCode name")
    .sort({ date: -1 })
    .limit(5)
    .select("date course")
    .lean();

  return {
    overall: {
      totalClasses: totalRecords,
      present: totalPresent,
      absent: totalRecords - totalPresent,
      percentage:
        totalRecords > 0
          ? Math.round((totalPresent / totalRecords) * 1000) / 10
          : 0,
    },
    perCourse: perCourse.map((c) => ({
      course: c.courseCode || c.courseName || String(c.courseId),
      courseName: c.courseName || undefined,
      totalClasses: c.total,
      present: c.present,
      absent: c.absent,
      percentage: c.percentage,
    })),
    recentAbsences: recentAbsences.map((a) => ({
      date: a.date,
      course: a.course?.courseCode || a.course?.name || null,
    })),
    // Internal only — removed before the context is sent to the AI service.
    courseIds: perCourse.map((c) => c.courseId).filter(Boolean),
  };
};

// Own examination results — bounded list + summary stats.
const buildResultsSlice = async (studentId) => {
  const results = await Result.find({ student: studentId })
    .populate("course", "courseCode name")
    .populate("examination", "name examType date totalMarks passingMarks status")
    .sort({ createdAt: -1 })
    .limit(30)
    .select(
      "course examination marksObtained totalMarks percentage grade status remarks createdAt"
    )
    .lean();

  const totalMarksObtained = results.reduce((s, r) => s + (r.marksObtained || 0), 0);
  const totalMarks = results.reduce((s, r) => s + (r.totalMarks || 0), 0);

  return {
    summary: {
      totalResults: results.length,
      passed: results.filter((r) => r.status === "Pass").length,
      failed: results.filter((r) => r.status === "Fail").length,
      overallPercentage:
        totalMarks > 0
          ? Math.round((totalMarksObtained / totalMarks) * 1000) / 10
          : 0,
    },
    results: results.map((r) => ({
      course: r.course?.courseCode || r.course?.name || null,
      courseName: r.course?.name || undefined,
      exam: r.examination?.name || null,
      examType: r.examination?.examType || null,
      examDate: r.examination?.date || null,
      marksObtained: r.marksObtained,
      totalMarks: r.totalMarks,
      percentage: r.percentage,
      grade: r.grade,
      status: r.status,
    })),
    // Course IDs this student has results in — reused for exam scoping.
    courseIds: [...new Set(results.map((r) => r.course?._id?.toString()).filter(Boolean))],
  };
};

// Upcoming scheduled exams. Scoped to courses the student has records in;
// falls back to institution-wide upcoming exams (students already have
// read access to the exam catalog per existing RBAC).
const buildExamsSlice = async (courseIds) => {
  const query = { status: "Scheduled", date: { $gte: startOfToday() } };
  if (courseIds && courseIds.length) {
    query.course = { $in: courseIds };
  }

  const exams = await Examination.find(query)
    .populate("course", "courseCode name")
    .sort({ date: 1 })
    .limit(10)
    .select("name examType date time venue totalMarks passingMarks course")
    .lean();

  return {
    scopedToStudentCourses: !!(courseIds && courseIds.length),
    upcoming: exams.map((e) => ({
      exam: e.name,
      type: e.examType,
      date: e.date,
      time: e.time || undefined,
      venue: e.venue || undefined,
      course: e.course?.courseCode || e.course?.name || null,
      courseName: e.course?.name || undefined,
      totalMarks: e.totalMarks,
      passingMarks: e.passingMarks,
    })),
  };
};

// Enforce the serialized size cap by dropping lower-priority detail in stages.
const enforceSizeCap = (ctx) => {
  let json = JSON.stringify(ctx);
  if (json.length <= MAX_CONTEXT_CHARS) return json;

  // Stage 1: drop recent absences detail
  if (ctx.attendance?.recentAbsences) {
    delete ctx.attendance.recentAbsences;
    json = JSON.stringify(ctx);
    if (json.length <= MAX_CONTEXT_CHARS) return json;
  }

  // Stage 2: collapse results list to summary only
  if (ctx.results?.results) {
    ctx.results.results = ctx.results.results.slice(0, 10);
    json = JSON.stringify(ctx);
    if (json.length <= MAX_CONTEXT_CHARS) return json;
  }

  // Stage 3: minimal fallback — profile + note only
  return JSON.stringify({
    role: ctx.role,
    profile: ctx.profile || null,
    note: "Detailed records omitted due to size limits.",
  });
};

// Build the ERP context for a student user. `message` is the raw chat text
// used ONLY for intent classification — never for querying.
const buildStudentErpContext = async (user, message) => {
  const intents = detectIntents(message || "");
  const ctx = {
    role: "student",
    intents,
    generatedAt: new Date().toISOString(),
  };

  const student = await getLinkedStudent(user);
  if (!student) {
    ctx.profile = null;
    ctx.note =
      "No student academic record is linked to this account. Record questions cannot be answered.";
    return enforceSizeCap(ctx);
  }

  // Minimal profile — no phone/email/PII beyond what the student already sees.
  ctx.profile = {
    studentId: student.studentId,
    name: student.name,
    course: student.course,
    year: student.year,
    department: student.department || undefined,
    status: student.status,
  };

  const needAttendance = intents.includes("attendance");
  const needResults = intents.includes("results");
  const needExams = intents.includes("exams") || intents.includes("general");

  // Track course IDs inferred from results for exam scoping.
  let resultCourseIds = [];
  let attendanceCourseIds = [];

  if (needAttendance) {
    const att = await buildAttendanceSlice(student._id);
    attendanceCourseIds = att.courseIds || [];
    delete att.courseIds;
    ctx.attendance = att;
  }

  if (needResults) {
    const res = await buildResultsSlice(student._id);
    resultCourseIds = res.courseIds || [];
    delete res.courseIds; // internal only — not sent to the model
    ctx.results = res;
  }

  if (needExams) {
    // Prefer result-derived courses; fall back to attendance courses.
    const courseIds = resultCourseIds.length
      ? resultCourseIds
      : attendanceCourseIds.length
        ? attendanceCourseIds
        : await getAttendanceCourseIds(student._id);
    ctx.upcomingExams = await buildExamsSlice(courseIds);
  }

  return enforceSizeCap(ctx);
};

// Helper: course IDs the student has attendance records in.
const getAttendanceCourseIds = async (studentId) => {
  const rows = await Attendance.distinct("course", { student: studentId });
  return rows.map((id) => id.toString());
};

module.exports = {
  detectIntents,
  buildStudentErpContext,
  MAX_CONTEXT_CHARS,
};
