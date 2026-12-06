// Regression: "__none__" CastError on course filters (Reports page).
// Covers the faculty zero-course sentinel AND invalid client-supplied
// course/student/examination params across reports + module list endpoints.
// Isolated campuscore360_test DB only.
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { assertTestUri, check, finish, Backend } = require("./helpers");

assertTestUri();

const connectDB = require(require("path").join(Backend, "config", "db"));
const User = require(require("path").join(Backend, "models", "User"));
const Faculty = require(require("path").join(Backend, "models", "Faculty"));
const Course = require(require("path").join(Backend, "models", "Course"));
const reports = require(require("path").join(Backend, "controllers", "reportsController"));
const attendanceCtrl = require(require("path").join(Backend, "controllers", "attendanceController"));
const examCtrl = require(require("path").join(Backend, "controllers", "examinationController"));
const resultCtrl = require(require("path").join(Backend, "controllers", "resultController"));

const RUN = `rf${Date.now().toString(36)}`;
const E = (n) => `${n}-${RUN}@rftest.dev`;
const created = { users: [], faculty: [], courses: [] };

const cleanup = async () => {
  await Promise.all([
    User.deleteMany({ _id: { $in: created.users } }),
    Faculty.deleteMany({ _id: { $in: created.faculty } }),
    Course.deleteMany({ _id: { $in: created.courses } }),
  ]);
};

// Minimal Express req/res mocks
const mkRes = () => {
  const r = { code: 200, body: null };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};
const call = async (fn, user, query = {}) => {
  const res = mkRes();
  await fn({ user, query, params: {}, body: {} }, res);
  return res;
};

(async () => {
  await connectDB();
  try {
    const hash = await bcrypt.hash("x".repeat(12), 10);
    // Faculty user + record with ZERO assigned courses — the CastError trigger
    const facUser = await User.create({ name: "RF Fac", email: E("fac"), password: hash, role: "faculty", isActive: true });
    created.users.push(facUser._id);
    const fac = await Faculty.create({ facultyId: `RF-${RUN}`, name: "RF Fac", email: E("fac-rec"), department: "Computer Science", designation: "Lecturer", userId: facUser._id, status: "Active" });
    created.faculty.push(fac._id);
    const admin = await User.create({ name: "RF Adm", email: E("adm"), password: hash, role: "admin", isActive: true });
    created.users.push(admin._id);
    const course = await Course.create({ courseCode: `RC${RUN.slice(-3)}`, name: "RF Course", department: "CSE", credits: 4, semester: "3rd Semester", status: "Active" });
    created.courses.push(course._id);

    // ---- Faculty with zero courses: previously CastError ----
    const f1 = await call(reports.getAttendanceReports, facUser, {});
    check("F1 faculty-0course attendance report 200", f1.code === 200 && f1.body?.success === true);
    check("F2 empty courseReports", Array.isArray(f1.body?.courseReports) && f1.body.courseReports.length === 0);

    const f2 = await call(reports.getExaminationReports, facUser, {});
    check("F3 faculty-0course exam report 200", f2.code === 200);

    // Module list endpoints with same sentinel
    const handlers = [
      ["attendance", attendanceCtrl.getAttendance],
      ["examinations", examCtrl.getExaminations],
      ["results", resultCtrl.getResults],
    ];
    for (const [name, fn] of handlers) {
      const r = await call(fn, facUser, {});
      check(`F4 ${name} list 200 for 0-course faculty`, r.code === 200);
    }

    // ---- Filter normalization & validation ----
    // "All Courses" (any casing) = NO filter -> 200. Invalid IDs -> 400.
    const cases = [
      ["All Courses", 200], ["all courses", 200], ["  ALL COURSES  ", 200],
      ["__none__", 400], ["undefined", 400], ["not-an-objectid", 400],
    ];
    for (const [q, expected] of cases) {
      const params = { course: q };
      const r1 = await call(reports.getAttendanceReports, admin, params);
      const r2 = await call(reports.getExaminationReports, admin, params);
      check(`V1 course=${JSON.stringify(q)} -> ${expected}`, r1.code === expected && r2.code === expected);
    }
    // Missing/empty course -> 200 (no filter)
    check("V1b missing course -> 200",
      (await call(reports.getAttendanceReports, admin, {})).code === 200 &&
      (await call(reports.getExaminationReports, admin, {})).code === 200);
    // "All Courses" on module list endpoints -> 200 too
    check("V1c attendance list All Courses -> 200",
      (await call(attendanceCtrl.getAttendance, admin, { course: "All Courses" })).code === 200);
    check("V1d exams list All Courses -> 200",
      (await call(examCtrl.getExaminations, admin, { course: "All Courses" })).code === 200);
    check("V1e results list All Courses -> 200",
      (await call(resultCtrl.getResults, admin, { course: "All Courses" })).code === 200);

    // Module endpoints: invalid course/student/examination -> 400
    const inv = { course: "__none__" };
    check("V2 attendance list invalid course 400", (await call(attendanceCtrl.getAttendance, admin, inv)).code === 400);
    check("V3 exams list invalid course 400", (await call(examCtrl.getExaminations, admin, inv)).code === 400);
    check("V4 results list invalid course 400", (await call(resultCtrl.getResults, admin, inv)).code === 400);
    check("V5 attendance invalid student 400", (await call(attendanceCtrl.getAttendance, admin, { student: "bad" })).code === 400);
    check("V6 results invalid student+exam 400", (await call(resultCtrl.getResults, admin, { student: "bad", examination: "bad" })).code === 400);

    // ---- Valid filters still work ----
    const vr = await call(reports.getAttendanceReports, admin, { course: course._id.toString() });
    check("V7 valid course ObjectId -> 200", vr.code === 200);
    const ve = await call(reports.getExaminationReports, admin, { course: course._id.toString() });
    check("V8 exam report valid course -> 200", ve.code === 200);
    const va = await call(attendanceCtrl.getAttendance, admin, { course: course._id.toString() });
    check("V9 attendance list valid course -> 200", va.code === 200);
    const adminAll = await call(reports.getAttendanceReports, admin, {});
    check("V10 admin all-courses -> 200", adminAll.code === 200);

    // Faculty requesting a course they don't own -> still 403 (RBAC intact)
    const fOwn = await call(reports.getAttendanceReports, facUser, { course: course._id.toString() });
    check("V11 unassigned course -> 403", fOwn.code === 403);
    // Faculty "All Courses" -> scoped to assigned courses (empty for 0-course faculty), never unfiltered
    const fAll = await call(reports.getAttendanceReports, facUser, { course: "All Courses" });
    check("V12 faculty All Courses -> 200 scoped", fAll.code === 200 && fAll.body?.courseReports?.length === 0);

  } finally {
    await cleanup();
  }
  await finish(mongoose);
})().catch(async (e) => {
  console.error("TEST ERROR", e);
  await cleanup().catch(() => {});
  await finish(mongoose);
});
