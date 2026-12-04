// Permission-scoped ERP context builder for Campus AI (Phase 3A — student only).
//
// RULES:
// - All data access happens HERE, server-side, after JWT auth (req.user).
// - Student identity is resolved via getLinkedStudent() — never from client input.
// - Only the authenticated student's OWN records are ever queried.
// - Output is a bounded JSON string injected into the Gemini prompt.
// - Gemini never touches MongoDB directly.

const mongoose = require("mongoose");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const Attendance = require("../models/Attendance");
const Result = require("../models/Result");
const Examination = require("../models/Examination");
const Course = require("../models/Course");
const Department = require("../models/Department");
const AcademicSession = require("../models/AcademicSession");
const SystemSettings = require("../models/SystemSettings");
const {
  getLinkedStudent,
  getLinkedFaculty,
  getFacultyCourseIds,
} = require("../utils/roleAccess");

// Hard cap on serialized context sent to the AI service (~2k tokens).
const MAX_CONTEXT_CHARS = 8000;

const INTENT_PATTERNS = [
  {
    intent: "attendance",
    pattern: /\b(attendance|attend|present|absent|absenteeism|classes|lectures|missed|on time)\b/i,
  },
  {
    intent: "results",
    pattern: /\b(results?|marks?|grades?|scores?|sgpa|cgpa|perform\w*|transcript|fail|passed?)\b/i,
  },
  {
    intent: "exams",
    pattern: /\b(exams?|examinations?|tests?|quizzes|mid-?terms?|finals?|upcoming|schedule|venue|hall ticket)\b/i,
  },
  {
    intent: "courses",
    pattern: /\b(courses?|subjects?|teaching|assigned|syllabus|classes i (teach|handle)|my students?)\b/i,
  },
  {
    intent: "overview",
    pattern: /\b(overview|summary|statistics|stats|enrollment|institution|institutional|how many|total)\b/i,
  },
  {
    intent: "departments",
    pattern: /\b(departments?|branches|programs?|disciplines?)\b/i,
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
  // Exams slice for exams/general — and for any other intent (e.g. "courses"),
  // matching the previous "general" fallback behaviour.
  const needExams = intents.some((i) => i !== "attendance" && i !== "results");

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

// ===================== Faculty context (Phase 3B) =====================
//
// Same rules as the student builder, plus:
// - Faculty identity via getLinkedFaculty(); course scope via
//   getFacultyCourseIds() — the ONLY source of course IDs. Client input is
//   never trusted for identity or scoping.
// - No institution-wide fallback: empty course list => empty slices.
// - Student PII limited to name + studentId.

// Course-wise attendance aggregates restricted to assigned courses.
const buildFacultyAttendanceSlice = async (courseIds) => {
  const perCourse = await Attendance.aggregate([
    { $match: { course: { $in: courseIds } } },
    {
      $group: {
        _id: "$course",
        total: { $sum: 1 },
        present: { $sum: { $cond: [{ $eq: ["$status", "Present"] }, 1, 0] } },
        students: { $addToSet: "$student" },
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
        studentCount: { $size: "$students" },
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

  return {
    overall: {
      totalRecords,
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
      studentCount: c.studentCount,
      totalRecords: c.total,
      present: c.present,
      absent: c.absent,
      percentage: c.percentage,
    })),
    courseIds: perCourse.map((c) => c.courseId).filter(Boolean),
  };
};

// Students below 75% attendance within the faculty's assigned courses.
// Returns name + studentId only — no email/phone/PII.
const LOW_ATTENDANCE_THRESHOLD = 75;
const LOW_ATTENDANCE_LIMIT = 10;

const buildLowAttendanceSlice = async (courseIds) => {
  const rows = await Attendance.aggregate([
    { $match: { course: { $in: courseIds } } },
    {
      $group: {
        _id: { course: "$course", student: "$student" },
        total: { $sum: 1 },
        present: { $sum: { $cond: [{ $eq: ["$status", "Present"] }, 1, 0] } },
      },
    },
    {
      $project: {
        _id: 0,
        courseId: "$_id.course",
        studentId: "$_id.student",
        total: 1,
        present: 1,
        percentage: {
          $cond: [
            { $gt: ["$total", 0] },
            { $round: [{ $multiply: [{ $divide: ["$present", "$total"] }, 100] }, 1] },
            0,
          ],
        },
      },
    },
    { $match: { percentage: { $lt: LOW_ATTENDANCE_THRESHOLD } } },
    { $sort: { percentage: 1 } },
    { $limit: LOW_ATTENDANCE_LIMIT },
    {
      $lookup: {
        from: "students",
        localField: "studentId",
        foreignField: "_id",
        as: "student",
      },
    },
    { $unwind: { path: "$student", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "courses",
        localField: "courseId",
        foreignField: "_id",
        as: "course",
      },
    },
    { $unwind: { path: "$course", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        studentName: "$student.name",
        studentCode: "$student.studentId",
        course: "$course.courseCode",
        courseName: "$course.name",
        totalClasses: "$total",
        present: 1,
        percentage: 1,
      },
    },
  ]);

  return rows.map((r) => ({
    student: r.studentName || "Unknown",
    studentId: r.studentCode || null,
    course: r.course || r.courseName || null,
    courseName: r.courseName || undefined,
    totalClasses: r.totalClasses,
    present: r.present,
    attendancePercentage: r.percentage,
  }));
};

// Per-exam + per-course result aggregates for assigned courses, plus a
// bounded list of the most recent individual results (name + studentId only).
const buildFacultyResultsSlice = async (courseIds) => {
  const perExam = await Result.aggregate([
    { $match: { course: { $in: courseIds } } },
    {
      $group: {
        _id: { course: "$course", examination: "$examination" },
        total: { $sum: 1 },
        passed: { $sum: { $cond: [{ $eq: ["$status", "Pass"] }, 1, 0] } },
        avgPct: { $avg: "$percentage" },
        high: { $max: "$percentage" },
        low: { $min: "$percentage" },
      },
    },
    {
      $lookup: {
        from: "courses",
        localField: "_id.course",
        foreignField: "_id",
        as: "course",
      },
    },
    { $unwind: { path: "$course", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "examinations",
        localField: "_id.examination",
        foreignField: "_id",
        as: "exam",
      },
    },
    { $unwind: { path: "$exam", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        course: "$course.courseCode",
        courseName: "$course.name",
        exam: "$exam.name",
        examType: "$exam.examType",
        examDate: "$exam.date",
        students: "$total",
        passed: 1,
        failed: { $subtract: ["$total", "$passed"] },
        passRate: {
          $cond: [
            { $gt: ["$total", 0] },
            { $round: [{ $multiply: [{ $divide: ["$passed", "$total"] }, 100] }, 1] },
            0,
          ],
        },
        averagePercentage: { $round: ["$avgPct", 1] },
        highest: "$high",
        lowest: "$low",
      },
    },
    { $sort: { examDate: -1 } },
    { $limit: 15 },
  ]);

  const recent = await Result.find({ course: { $in: courseIds } })
    .populate("student", "name studentId")
    .populate("course", "courseCode name")
    .populate("examination", "name examType date")
    .sort({ createdAt: -1 })
    .limit(15)
    .select(
      "student course examination marksObtained totalMarks percentage grade status createdAt"
    )
    .lean();

  return {
    perExam,
    recent: recent.map((r) => ({
      student: r.student?.name || "Unknown",
      studentId: r.student?.studentId || null,
      course: r.course?.courseCode || null,
      exam: r.examination?.name || null,
      examType: r.examination?.examType || null,
      examDate: r.examination?.date || null,
      marksObtained: r.marksObtained,
      totalMarks: r.totalMarks,
      percentage: r.percentage,
      grade: r.grade,
      status: r.status,
    })),
  };
};

// Faculty size cap — staged trimming tailored to the faculty context shape.
const enforceFacultySizeCap = (ctx) => {
  let json = JSON.stringify(ctx);
  if (json.length <= MAX_CONTEXT_CHARS) return json;

  // Stage 1: drop low-attendance student list
  if (ctx.attendance?.lowAttendanceStudents) {
    delete ctx.attendance.lowAttendanceStudents;
    json = JSON.stringify(ctx);
    if (json.length <= MAX_CONTEXT_CHARS) return json;
  }

  // Stage 2: shrink recent results to 5
  if (ctx.results?.recent?.length > 5) {
    ctx.results.recent = ctx.results.recent.slice(0, 5);
    json = JSON.stringify(ctx);
    if (json.length <= MAX_CONTEXT_CHARS) return json;
  }

  // Stage 3: drop per-exam detail
  if (ctx.results?.perExam) {
    ctx.results.perExam = ctx.results.perExam.slice(0, 5);
    json = JSON.stringify(ctx);
    if (json.length <= MAX_CONTEXT_CHARS) return json;
  }

  // Stage 4: minimal fallback
  return JSON.stringify({
    role: ctx.role,
    profile: ctx.profile || null,
    courses: ctx.courses || [],
    note: "Detailed records omitted due to size limits.",
  });
};

const wantsStudentInsights = (message) =>
  /\b(student|students|pupil|weak|struggling|remedial|improv|defaulter|low attendance|attendance of)\b/i.test(
    message || ""
  );

// Build the ERP context for a faculty user.
const buildFacultyErpContext = async (user, message) => {
  const intents = detectIntents(message || "");
  const msg = message || "";
  const ctx = {
    role: "faculty",
    intents,
    generatedAt: new Date().toISOString(),
  };

  const faculty = await getLinkedFaculty(user);
  if (!faculty) {
    ctx.profile = null;
    ctx.note =
      "No faculty record is linked to this account. Record questions cannot be answered.";
    return enforceFacultySizeCap(ctx);
  }

  ctx.profile = {
    facultyId: faculty.facultyId,
    name: faculty.name,
    department: faculty.department,
    designation: faculty.designation,
    status: faculty.status,
  };

  // Convert to ObjectId — aggregation $match does NOT cast strings like
  // find() queries do, so raw string IDs would silently match nothing.
  const courseIds = (await getFacultyCourseIds(user)).map(
    (id) => new mongoose.Types.ObjectId(id)
  );
  ctx.courses = courseIds.length
    ? await Course.find({ _id: { $in: courseIds } })
        .select("courseCode name department credits semester status")
        .sort({ courseCode: 1 })
        .lean()
    : [];

  if (!courseIds.length) {
    ctx.note =
      "No courses are currently assigned to this faculty member. Academic record questions cannot be answered.";
    return enforceFacultySizeCap(ctx);
  }

  const needAttendance = intents.includes("attendance") || wantsStudentInsights(msg);
  const needResults = intents.includes("results");
  const needExams =
    intents.includes("exams") ||
    intents.includes("general") ||
    intents.includes("courses");

  if (needAttendance) {
    const att = await buildFacultyAttendanceSlice(courseIds);
    delete att.courseIds;
    if (wantsStudentInsights(msg)) {
      att.lowAttendanceStudents = await buildLowAttendanceSlice(courseIds);
    }
    ctx.attendance = att;
  }

  if (needResults) {
    ctx.results = await buildFacultyResultsSlice(courseIds);
  }

  if (needExams) {
    // Reuse the student exam slice — courseIds are always non-empty here,
    // so it is strictly scoped to assigned courses.
    const exams = await buildExamsSlice(courseIds);
    ctx.upcomingExams = {
      scopedToAssignedCourses: exams.scopedToStudentCourses,
      upcoming: exams.upcoming,
    };
  }

  return enforceFacultySizeCap(ctx);
};

// Helper: course IDs the student has attendance records in.
const getAttendanceCourseIds = async (studentId) => {
  const rows = await Attendance.distinct("course", { student: studentId });
  return rows.map((id) => id.toString());
};

// ===================== Admin context (Phase 3C) =====================
//
// Institutional aggregates ONLY — never individual student/faculty records,
// contact details, or per-student marks lists. Admin identity comes from
// req.user (verified JWT); no client-supplied IDs or roles are trusted.

// Institutional overview — always included for admin (small, high-value).
const buildAdminOverviewSlice = async () => {
  const todayStart = startOfToday();

  const [
    totalStudents,
    totalFaculty,
    totalCourses,
    totalDepartments,
    attTotal,
    attPresent,
    attTodayPresent,
    attTodayTotal,
    upcomingExamCount,
    settings,
    currentSession,
  ] = await Promise.all([
    Student.countDocuments({ status: "Active" }),
    Faculty.countDocuments({ status: "Active" }),
    Course.countDocuments({ status: "Active" }),
    Department.countDocuments(),
    Attendance.countDocuments(),
    Attendance.countDocuments({ status: "Present" }),
    Attendance.countDocuments({
      status: "Present",
      date: { $gte: todayStart },
    }),
    Attendance.countDocuments({ date: { $gte: todayStart } }),
    Examination.countDocuments({
      status: "Scheduled",
      date: { $gte: todayStart },
    }),
    SystemSettings.findOne()
      .select("institutionName institutionCode academicYear")
      .lean(),
    AcademicSession.findOne({ current: true })
      .select("name startDate endDate status")
      .lean(),
  ]);

  return {
    institution: settings
      ? {
          name: settings.institutionName,
          code: settings.institutionCode,
          academicYear: settings.academicYear || undefined,
        }
      : undefined,
    currentSession: currentSession || undefined,
    counts: {
      activeStudents: totalStudents,
      activeFaculty: totalFaculty,
      activeCourses: totalCourses,
      departments: totalDepartments,
    },
    attendance: {
      overallPercentage:
        attTotal > 0 ? Math.round((attPresent / attTotal) * 1000) / 10 : 0,
      todayPercentage:
        attTodayTotal > 0
          ? Math.round((attTodayPresent / attTodayTotal) * 1000) / 10
          : 0,
      todayPresent: attTodayPresent,
      todayTotal: attTodayTotal,
    },
    upcomingExamsScheduled: upcomingExamCount,
  };
};

// Institution-wide per-course attendance — worst courses first.
const buildAdminAttendanceSlice = async () => {
  const perCourse = await Attendance.aggregate([
    {
      $group: {
        _id: "$course",
        total: { $sum: 1 },
        present: { $sum: { $cond: [{ $eq: ["$status", "Present"] }, 1, 0] } },
        students: { $addToSet: "$student" },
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
        course: "$course.courseCode",
        courseName: "$course.name",
        studentCount: { $size: "$students" },
        totalRecords: "$total",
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
    { $limit: 15 },
  ]);

  const [attTotal, attPresent] = await Promise.all([
    Attendance.countDocuments(),
    Attendance.countDocuments({ status: "Present" }),
  ]);

  return {
    overallPercentage:
      attTotal > 0 ? Math.round((attPresent / attTotal) * 1000) / 10 : 0,
    perCourse,
  };
};

// Institution-wide per-exam result aggregates (no individual marks).
const buildAdminResultsSlice = async () => {
  const perExam = await Result.aggregate([
    {
      $group: {
        _id: "$examination",
        total: { $sum: 1 },
        passed: { $sum: { $cond: [{ $eq: ["$status", "Pass"] }, 1, 0] } },
        avgPct: { $avg: "$percentage" },
        high: { $max: "$percentage" },
        low: { $min: "$percentage" },
      },
    },
    {
      $lookup: {
        from: "examinations",
        localField: "_id",
        foreignField: "_id",
        as: "exam",
      },
    },
    { $unwind: { path: "$exam", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "courses",
        localField: "exam.course",
        foreignField: "_id",
        as: "course",
      },
    },
    { $unwind: { path: "$course", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        exam: "$exam.name",
        examType: "$exam.examType",
        examDate: "$exam.date",
        examStatus: "$exam.status",
        course: "$course.courseCode",
        courseName: "$course.name",
        students: "$total",
        passed: 1,
        failed: { $subtract: ["$total", "$passed"] },
        passRate: {
          $cond: [
            { $gt: ["$total", 0] },
            { $round: [{ $multiply: [{ $divide: ["$passed", "$total"] }, 100] }, 1] },
            0,
          ],
        },
        averagePercentage: { $round: ["$avgPct", 1] },
        highest: "$high",
        lowest: "$low",
      },
    },
    { $sort: { examDate: -1 } },
    { $limit: 15 },
  ]);

  const [overall] = await Result.aggregate([
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        passed: { $sum: { $cond: [{ $eq: ["$status", "Pass"] }, 1, 0] } },
        avgPct: { $avg: "$percentage" },
      },
    },
    {
      $project: {
        _id: 0,
        totalResults: "$total",
        totalPassed: "$passed",
        totalFailed: { $subtract: ["$total", "$passed"] },
        overallPassRate: {
          $cond: [
            { $gt: ["$total", 0] },
            { $round: [{ $multiply: [{ $divide: ["$passed", "$total"] }, 100] }, 1] },
            0,
          ],
        },
        overallAveragePercentage: { $round: ["$avgPct", 1] },
      },
    },
  ]);

  return {
    overall: overall || {
      totalResults: 0,
      totalPassed: 0,
      totalFailed: 0,
      overallPassRate: 0,
      overallAveragePercentage: 0,
    },
    perExam,
  };
};

// Department breakdown — explicitly based on the department FIELD VALUES
// stored on Student/Faculty/Course records, NOT necessarily official
// Department collection documents.
const buildAdminDepartmentsSlice = async () => {
  const [departments, stuByDept, facByDept, courseByDept] = await Promise.all([
    Department.find().select("name code status").sort({ name: 1 }).lean(),
    Student.aggregate([
      { $match: { status: "Active" } },
      { $group: { _id: "$department", count: { $sum: 1 } } },
    ]),
    Faculty.aggregate([
      { $match: { status: "Active" } },
      { $group: { _id: "$department", count: { $sum: 1 } } },
    ]),
    Course.aggregate([
      { $match: { status: "Active" } },
      { $group: { _id: "$department", count: { $sum: 1 } } },
    ]),
  ]);

  const toMap = (rows) =>
    Object.fromEntries(
      rows.map((r) => [r._id || "(not set)", r.count])
    );
  const stuMap = toMap(stuByDept);
  const facMap = toMap(facByDept);
  const courseMap = toMap(courseByDept);

  const deptNames = new Set([
    ...Object.keys(stuMap),
    ...Object.keys(facMap),
    ...Object.keys(courseMap),
    ...departments.map((d) => d.name),
  ]);

  const breakdown = [...deptNames]
    .map((name) => ({
      department: name,
      students: stuMap[name] || 0,
      faculty: facMap[name] || 0,
      courses: courseMap[name] || 0,
      officialRecord: departments.find((d) => d.name === name)?.code || null,
    }))
    .sort((a, b) => b.students - a.students);

  return {
    note: "Counts are grouped by the department field values stored on Student/Faculty/Course records — they may not exactly match official Department records.",
    breakdown,
  };
};

// Active course catalog — bounded list (institutional data, admin-only).
const buildAdminCoursesSlice = async () => {
  const courses = await Course.find({ status: "Active" })
    .populate("faculty", "name facultyId")
    .select("courseCode name department credits semester faculty")
    .sort({ courseCode: 1 })
    .limit(30)
    .lean();

  return {
    totalActive: await Course.countDocuments({ status: "Active" }),
    courses: courses.map((c) => ({
      code: c.courseCode,
      name: c.name,
      department: c.department,
      credits: c.credits,
      semester: c.semester,
      faculty: c.faculty?.name || null,
    })),
  };
};

// Admin size cap — staged trimming for the institutional context shape.
const enforceAdminSizeCap = (ctx) => {
  let json = JSON.stringify(ctx);
  if (json.length <= MAX_CONTEXT_CHARS) return json;

  // Stage 1: shrink course catalog to 10
  if (ctx.courses?.courses?.length > 10) {
    ctx.courses.courses = ctx.courses.courses.slice(0, 10);
    json = JSON.stringify(ctx);
    if (json.length <= MAX_CONTEXT_CHARS) return json;
  }

  // Stage 2: shrink per-course attendance to 8
  if (ctx.attendance?.perCourse?.length > 8) {
    ctx.attendance.perCourse = ctx.attendance.perCourse.slice(0, 8);
    json = JSON.stringify(ctx);
    if (json.length <= MAX_CONTEXT_CHARS) return json;
  }

  // Stage 3: shrink per-exam results to 8
  if (ctx.results?.perExam?.length > 8) {
    ctx.results.perExam = ctx.results.perExam.slice(0, 8);
    json = JSON.stringify(ctx);
    if (json.length <= MAX_CONTEXT_CHARS) return json;
  }

  // Stage 4: drop department breakdown detail
  if (ctx.departments?.breakdown) {
    ctx.departments.breakdown = ctx.departments.breakdown.slice(0, 8);
    json = JSON.stringify(ctx);
    if (json.length <= MAX_CONTEXT_CHARS) return json;
  }

  // Stage 5: minimal fallback — overview only
  return JSON.stringify({
    role: ctx.role,
    profile: ctx.profile || null,
    overview: ctx.overview || null,
    note: "Detailed records omitted due to size limits.",
  });
};

// Build the ERP context for an admin user — institutional aggregates only.
const buildAdminErpContext = async (user, message) => {
  const intents = detectIntents(message || "");
  const ctx = {
    role: "admin",
    intents,
    generatedAt: new Date().toISOString(),
  };

  ctx.profile = { name: user.name, role: "admin" };
  ctx.overview = await buildAdminOverviewSlice();

  const needAttendance = intents.includes("attendance");
  const needResults = intents.includes("results");
  const needExams =
    intents.includes("exams") ||
    intents.includes("general") ||
    intents.includes("courses") ||
    intents.includes("overview");
  const needDepartments = intents.includes("departments");
  const needCourses = intents.includes("courses");

  if (needAttendance) {
    ctx.attendance = await buildAdminAttendanceSlice();
  }
  if (needResults) {
    ctx.results = await buildAdminResultsSlice();
  }
  if (needExams) {
    // No course filter — institution-wide upcoming exams (bounded at 10).
    const exams = await buildExamsSlice(null);
    ctx.upcomingExams = {
      scopedToAssignedCourses: false,
      upcoming: exams.upcoming,
    };
  }
  if (needDepartments) {
    ctx.departments = await buildAdminDepartmentsSlice();
  }
  if (needCourses) {
    ctx.courses = await buildAdminCoursesSlice();
  }

  return enforceAdminSizeCap(ctx);
};

module.exports = {
  detectIntents,
  buildStudentErpContext,
  buildFacultyErpContext,
  buildAdminErpContext,
  MAX_CONTEXT_CHARS,
};
