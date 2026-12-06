// Academic alerts (low attendance <75%, low marks=Fail) — state dedupe,
// recovery resolution, student isolation. Isolated campuscore360_test DB.
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { assertTestUri, check, finish, Backend, sleep } = require("./helpers");

assertTestUri();

const connectDB = require(require("path").join(Backend, "config", "db"));
const User = require(require("path").join(Backend, "models", "User"));
const Student = require(require("path").join(Backend, "models", "Student"));
const Course = require(require("path").join(Backend, "models", "Course"));
const Attendance = require(require("path").join(Backend, "models", "Attendance"));
const Notification = require(require("path").join(Backend, "models", "Notification"));
const StudentAlert = require(require("path").join(Backend, "models", "StudentAlert"));
const { evaluateAttendanceForStudents, evaluateResultAlert } = require(require("path").join(Backend, "services", "academicAlerts"));

const RUN = `aa${Date.now().toString(36)}`;
const E = (n) => `${n}-${RUN}@aatest.dev`;
const created = { users: [], students: [], courses: [], attendance: [], alerts: [], notifications: [] };

const cleanup = async () => {
  await Promise.all([
    User.deleteMany({ _id: { $in: created.users } }),
    Student.deleteMany({ _id: { $in: created.students } }),
    Course.deleteMany({ _id: { $in: created.courses } }),
    Attendance.deleteMany({ _id: { $in: created.attendance } }),
    StudentAlert.deleteMany({ _id: { $in: created.alerts } }),
    Notification.deleteMany({ _id: { $in: created.notifications } }),
  ]);
};

const notifCount = async (userId, titlePrefix) =>
  Notification.countDocuments({ userId, title: { $regex: `^${titlePrefix}` } });

const trackAlerts = async () => {
  const docs = await StudentAlert.find({}).lean();
  docs.forEach((d) => { if (!created.alerts.includes(d._id.toString())) created.alerts.push(d._id); });
};
const trackNotifs = async (userId) => {
  const docs = await Notification.find({ userId }).lean();
  docs.forEach((d) => { if (!created.notifications.map(String).includes(d._id.toString())) created.notifications.push(d._id); });
};

const mkAttendance = async (studentId, courseId, dayOffset, status) => {
  const d = new Date(Date.UTC(2026, 0, 1 + dayOffset));
  const rec = await Attendance.create({ student: studentId, course: courseId, date: d, status });
  created.attendance.push(rec._id);
  return rec;
};

(async () => {
  await connectDB();
  try {
    const hash = await bcrypt.hash("x".repeat(12), 10);
    const userA = await User.create({ name: "AA A", email: E("a"), password: hash, role: "student", isActive: true });
    const userB = await User.create({ name: "AA B", email: E("b"), password: hash, role: "student", isActive: true });
    created.users.push(userA._id, userB._id);
    const stuA = await Student.create({ studentId: `AA-A-${RUN}`, name: "AA StuA", email: E("sa"), course: "MCA", year: 1, userId: userA._id, status: "Active" });
    const stuB = await Student.create({ studentId: `AA-B-${RUN}`, name: "AA StuB", email: E("sb"), course: "MCA", year: 1, userId: userB._id, status: "Active" });
    created.students.push(stuA._id, stuB._id);
    const course = await Course.create({ courseCode: `AA${RUN.slice(-4).toUpperCase()}`, name: "Alerts Course", department: "CS", credits: 3, semester: "1st Semester", status: "Active" });
    created.courses.push(course._id);

    // ============ ATTENDANCE ============
    // 4 records, 2 present -> 50% < 75%
    for (let i = 0; i < 4; i++) await mkAttendance(stuA._id, course._id, i, i < 2 ? "Present" : "Absent");
    // Student B: 4/4 present -> 100%
    for (let i = 0; i < 4; i++) await mkAttendance(stuB._id, course._id, 10 + i, "Present");

    await evaluateAttendanceForStudents({ courseId: course._id, studentIds: [stuA._id, stuB._id], courseCode: "Alerts Course" });
    await trackAlerts(); await trackNotifs(userA._id); await trackNotifs(userB._id);
    await sleep(60);

    check("T1 below-75 triggers alert", (await notifCount(userA._id, "Low Attendance Alert")) === 1);
    check("T2 >=75 no alert", (await notifCount(userB._id, "Low Attendance Alert")) === 0);
    const alertA = await StudentAlert.findOne({ student: stuA._id, kind: "attendance" }).lean();
    check("T3 alert state active w/ value", alertA?.active === true && alertA.lastValue === 50);

    // Dedupe: same evaluation again -> no new notification
    await evaluateAttendanceForStudents({ courseId: course._id, studentIds: [stuA._id], courseCode: "Alerts Course" });
    await sleep(60);
    check("T4 repeat eval no spam", (await notifCount(userA._id, "Low Attendance Alert")) === 1);

    // Worsen by >=5: flip one Present->Absent => 25% (drop of 25) -> new alert
    const presentRec = await Attendance.findOne({ student: stuA._id, course: course._id, status: "Present" }).lean();
    await Attendance.updateOne({ _id: presentRec._id }, { status: "Absent" });
    await evaluateAttendanceForStudents({ courseId: course._id, studentIds: [stuA._id], courseCode: "Alerts Course" });
    await sleep(60);
    check("T5 worsen band notifies again", (await notifCount(userA._id, "Low Attendance Alert")) === 2);

    // Recovery: flip back -> >=75? currently 1/4=25%; make 3 present -> 75% -> resolve
    await Attendance.updateMany({ student: stuA._id, course: course._id }, { status: "Present" });
    await evaluateAttendanceForStudents({ courseId: course._id, studentIds: [stuA._id], courseCode: "Alerts Course" });
    await trackAlerts(); await sleep(60);
    const resolved = await StudentAlert.findOne({ student: stuA._id, kind: "attendance" }).lean();
    check("T6 recovery resolves state", resolved?.active === false);
    check("T7 recovery sends no notif", (await notifCount(userA._id, "Low Attendance Alert")) === 2);

    // Isolation: userB never got attendance alerts
    check("T8 student isolation", (await notifCount(userB._id, "Low Attendance Alert")) === 0);

    // ============ LOW MARKS ============
    const examId = new mongoose.Types.ObjectId();
    // Fail result
    await evaluateResultAlert({ studentId: stuA._id, courseId: course._id, examinationId: examId, status: "Fail", percentage: 40, marksObtained: 20, totalMarks: 50, courseCode: "Alerts Course", examName: "Midterm" });
    await sleep(60);
    check("M1 fail triggers alert", (await notifCount(userA._id, "Low Marks Alert")) === 1);

    // Same fail re-evaluated (update path) -> no dup
    await evaluateResultAlert({ studentId: stuA._id, courseId: course._id, examinationId: examId, status: "Fail", percentage: 42, marksObtained: 21, totalMarks: 50, courseCode: "Alerts Course", examName: "Midterm" });
    await sleep(60);
    check("M2 same-fail update no spam", (await notifCount(userA._id, "Low Marks Alert")) === 1);

    // Worsen to 30% (drop 12 >= 5) -> new alert
    await evaluateResultAlert({ studentId: stuA._id, courseId: course._id, examinationId: examId, status: "Fail", percentage: 30, marksObtained: 15, totalMarks: 50, courseCode: "Alerts Course", examName: "Midterm" });
    await sleep(60);
    check("M3 worsened fail notifies", (await notifCount(userA._id, "Low Marks Alert")) === 2);

    // Corrected to Pass -> resolve, no notif
    await evaluateResultAlert({ studentId: stuA._id, courseId: course._id, examinationId: examId, status: "Pass", percentage: 80, marksObtained: 40, totalMarks: 50, courseCode: "Alerts Course", examName: "Midterm" });
    await trackAlerts(); await sleep(60);
    const marksAlert = await StudentAlert.findOne({ student: stuA._id, kind: "marks", ref: String(examId) }).lean();
    check("M4 pass resolves alert", marksAlert?.active === false);
    check("M5 resolve sends no notif", (await notifCount(userA._id, "Low Marks Alert")) === 2);

    // Passing result never alerts
    await evaluateResultAlert({ studentId: stuB._id, courseId: course._id, examinationId: examId, status: "Pass", percentage: 90, marksObtained: 45, totalMarks: 50 });
    await sleep(60);
    check("M6 pass result no alert", (await notifCount(userB._id, "Low Marks Alert")) === 0);
    check("M7 student isolation marks", (await StudentAlert.countDocuments({ student: stuB._id, kind: "marks", active: true })) === 0);

    // Notification content sanity
    const n = await Notification.findOne({ userId: userA._id, title: /Low Attendance/ }).lean();
    check("M8 notif has course context", n && n.message.includes("75%"));

  } finally {
    await cleanup();
  }
  await finish(mongoose);
})().catch(async (e) => {
  console.error("TEST ERROR", e);
  await cleanup().catch(() => {});
  await finish(mongoose);
});
