// Academic alert evaluation — low attendance (<75%) and low marks (Fail).
// State lives in StudentAlert so repeated writes never spam: a notification
// is sent only on transition into alert or when the value worsens by >=5
// percentage points; recovery resolves the state silently.
// All functions are safe to await — internal try/catch, never throw.
const Attendance = require("../models/Attendance");
const Student = require("../models/Student");
const StudentAlert = require("../models/StudentAlert");
const { notify } = require("./notifications");

const ATTENDANCE_THRESHOLD = 75;
const WORSEN_BAND = 5;

const warn = (msg, extra = "") =>
  console.warn(JSON.stringify({ level: "warn", scope: "academicAlerts", msg, extra }));

const getOrCreateAlert = async ({ student, course, kind, ref }) => {
  try {
    return await StudentAlert.findOneAndUpdate(
      { student, course, kind, ref },
      { $setOnInsert: { student, course, kind, ref, active: false } },
      { upsert: true, new: true }
    );
  } catch (err) {
    // Duplicate-key race on upsert -> refetch
    return StudentAlert.findOne({ student, course, kind, ref });
  }
};

const notifyStudent = async (studentId, { title, message }) => {
  try {
    const stu = await Student.findById(studentId).select("userId").lean();
    if (stu?.userId) notify(stu.userId, { title, message, type: "academic" });
  } catch (err) {
    warn("notifyStudent failed", err.message);
  }
};

// Evaluate attendance for a set of students in ONE course.
// pct = Present / total records * 100 (authoritative Attendance collection).
const evaluateAttendanceForStudents = async ({ courseId, studentIds, courseCode = "" }) => {
  try {
    const ids = [...new Set((studentIds || []).filter(Boolean).map(String))];
    if (!ids.length || !courseId) return;

    const stats = await Attendance.aggregate([
      { $match: { course: new (require("mongoose").Types.ObjectId)(courseId), student: { $in: ids.map((id) => new (require("mongoose").Types.ObjectId)(id)) } } },
      { $group: { _id: "$student", total: { $sum: 1 }, present: { $sum: { $cond: [{ $eq: ["$status", "Present"] }, 1, 0] } } } },
    ]);
    const pctByStudent = new Map(stats.map((s) => [s._id.toString(), s.total ? (s.present / s.total) * 100 : 0]));

    for (const sid of ids) {
      try {
        const pct = pctByStudent.has(sid) ? pctByStudent.get(sid) : null;
        if (pct === null) continue; // no records -> nothing to evaluate
        const alert = await getOrCreateAlert({ student: sid, course: courseId, kind: "attendance", ref: "" });
        if (!alert) continue;

        if (pct < ATTENDANCE_THRESHOLD) {
          const worsened = alert.active && alert.lastBand != null && pct <= alert.lastBand - WORSEN_BAND;
          if (!alert.active || worsened) {
            const rounded = Math.round(pct * 10) / 10;
            alert.active = true;
            alert.lastValue = rounded;
            alert.lastBand = rounded;
            await alert.save();
            await notifyStudent(sid, {
              title: `Low Attendance Alert — ${courseCode || "Course"}`,
              message: `Your attendance is ${rounded}%. The required attendance is ${ATTENDANCE_THRESHOLD}%. Please improve your attendance.`,
            });
          } else {
            alert.lastValue = Math.round(pct * 10) / 10;
            await alert.save();
          }
        } else if (alert.active) {
          // Recovered to >= threshold -> resolve silently
          alert.active = false;
          alert.lastValue = Math.round(pct * 10) / 10;
          alert.lastBand = null;
          await alert.save();
        }
      } catch (inner) {
        warn("student eval failed", inner.message);
      }
    }
  } catch (err) {
    warn("evaluateAttendanceForStudents failed", err.message);
  }
};

// Evaluate a single result for low marks. status 'Fail' = below the
// exam's passing marks (computed authoritatively by Result.status).
const evaluateResultAlert = async ({ studentId, courseId, examinationId, status, percentage, marksObtained, totalMarks, courseCode = "", examName = "" }) => {
  try {
    if (!studentId || !courseId) return;
    const ref = String(examinationId || "");
    const alert = await getOrCreateAlert({ student: studentId, course: courseId, kind: "marks", ref });
    if (!alert) return;

    if (status === "Fail") {
      const pct = parseFloat(percentage) || 0;
      const worsened = alert.active && alert.lastBand != null && pct <= alert.lastBand - WORSEN_BAND;
      if (!alert.active || worsened) {
        alert.active = true;
        alert.lastValue = pct;
        alert.lastBand = pct;
        await alert.save();
        const marksTxt = totalMarks ? `${marksObtained}/${totalMarks}` : `${pct}%`;
        await notifyStudent(studentId, {
          title: `Low Marks Alert — ${courseCode || "Course"}`,
          message: `Your marks are ${marksTxt}${examName ? ` in ${examName}` : ""}, below the passing requirement. Please review your performance.`,
        });
      } else {
        alert.lastValue = pct;
        await alert.save();
      }
    } else if (alert.active) {
      // Corrected to Pass (or result removed upstream) -> resolve
      alert.active = false;
      alert.lastBand = null;
      await alert.save();
    }
  } catch (err) {
    warn("evaluateResultAlert failed", err.message);
  }
};

module.exports = { evaluateAttendanceForStudents, evaluateResultAlert, ATTENDANCE_THRESHOLD };
