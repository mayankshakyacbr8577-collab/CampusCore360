import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getExaminations,
  createExamination,
  updateExamination,
  deleteExamination,
} from "../../services/examinationService";
import {
  getResults,
  createResult,
  updateResult,
  deleteResult,
} from "../../services/resultService";
import { getCourses } from "../../services/courseService";
import { getStudents } from "../../services/studentService";
import { getMyFaculty } from "../../services/facultyService";
import "./examinations.css";

const EXAM_TYPES = ["Mid-term", "Final", "Assignment", "Quiz", "Practical"];
const EXAM_STATUSES = ["Scheduled", "Completed", "Cancelled"];

const toDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return isNaN(date) ? "" : date.toISOString().slice(0, 10);
};

const refId = (ref) => (ref && typeof ref === "object" ? ref._id : ref) || "";
const refName = (ref) =>
  ref && typeof ref === "object" ? ref.name || ref.courseCode || "" : ref || "";

const numberToYear = (num) => {
  const map = { 1: "1st Year", 2: "2nd Year", 3: "3rd Year", 4: "4th Year" };
  return map[num] || "";
};

const calculateGrade = (percentage) => {
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B+";
  if (percentage >= 60) return "B";
  if (percentage >= 50) return "C";
  if (percentage >= 40) return "D";
  return "F";
};

const splitTime = (time) => {
  if (!time) return { startTime: "", endTime: "" };
  const parts = String(time).split("-").map((p) => p.trim());
  return { startTime: parts[0] || "", endTime: parts[1] || "" };
};

// Map API examination (populated course) to UI shape
const mapExam = (e) => {
  const { startTime, endTime } = splitTime(e.time);
  const courseCode = e.course?.courseCode || "";
  return {
    _id: e._id,
    id: `${courseCode}-${e.examType}`,
    name: e.name,
    courseId: refId(e.course),
    courseCode,
    courseName: e.course?.name || "",
    examType: e.examType,
    date: toDateInput(e.date),
    startTime,
    endTime,
    venue: e.venue || "",
    totalMarks: e.totalMarks,
    passingMarks: e.passingMarks,
    status: e.status || "Scheduled",
  };
};

// Map API result (populated student/course/examination) to UI shape
const mapResult = (r) => ({
  _id: r._id,
  studentRef: r.student?._id || "",
  studentName: r.student?.name || "Unknown",
  studentCode: r.student?.studentId || "",
  studentCourse: r.student?.course || "",
  studentYear: r.student?.year,
  courseId: refId(r.course),
  courseCode: r.course?.courseCode || "",
  courseName: r.course?.name || "",
  examId: refId(r.examination),
  examName: r.examination?.name || "",
  examType: r.examination?.examType || "",
  examTotalMarks: r.examination?.totalMarks,
  marksObtained: r.marksObtained,
  totalMarks: r.totalMarks,
  percentage: r.percentage,
  grade: r.grade,
  status: r.status,
});

const emptySchedule = {
  name: "",
  courseId: "",
  examType: "Mid-term",
  date: "",
  startTime: "",
  endTime: "",
  venue: "",
  status: "Scheduled",
};

const emptyMarks = {
  studentRef: "",
  examId: "",
  marksObtained: "",
};

function Examinations() {
  const { user } = useAuth();
  const isFaculty = user?.role === "faculty";
  const [activeTab, setActiveTab] = useState("schedule");

  const [examSchedules, setExamSchedules] = useState([]);
  const [marksEntries, setMarksEntries] = useState([]);
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Exam Schedules State
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [newSchedule, setNewSchedule] = useState(emptySchedule);

  // Marks Entry State
  const [showMarksForm, setShowMarksForm] = useState(false);
  const [editingMarks, setEditingMarks] = useState(null);
  const [newMarks, setNewMarks] = useState(emptyMarks);

  // Delete Confirmation
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);
  const [deleteType, setDeleteType] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [examsData, resultsData, coursesData, studentsData] =
        await Promise.all([
          getExaminations(),
          getResults(),
          getCourses(),
          getStudents(),
        ]);

      setExamSchedules((examsData.data || []).map(mapExam));
      setMarksEntries((resultsData.data || []).map(mapResult));

      // Faculty only sees/schedules exams for their assigned courses
      let courseList = coursesData.data || [];
      if (isFaculty) {
        const myFacultyRes = await getMyFaculty();
        const myId = myFacultyRes?.data?._id;
        courseList = courseList.filter((c) => {
          const f = c.faculty;
          const fid = f && typeof f === "object" ? f._id : f;
          return fid === myId;
        });
      }

      setCourses(
        courseList.map((c) => ({
          _id: c._id,
          code: c.courseCode,
          name: c.name,
        }))
      );
      setStudents(
        (studentsData.students || []).map((s) => ({
          _id: s._id,
          id: s.studentId,
          name: s.name,
          course: s.course,
          year: s.year,
        }))
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load examination data."
      );
    } finally {
      setLoading(false);
    }
  }, [isFaculty]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // ================= EXAM SCHEDULES =================

  const schedulePayload = (form) => ({
    name: form.name.trim(),
    course: form.courseId,
    examType: form.examType,
    date: form.date,
    time:
      form.startTime && form.endTime
        ? `${form.startTime} - ${form.endTime}`
        : form.startTime || form.endTime || "",
    venue: form.venue?.trim() || "",
    status: form.status,
  });

  const handleAddSchedule = async () => {
    if (!newSchedule.name.trim() || !newSchedule.courseId || !newSchedule.date) {
      alert("Please enter exam name, select a course and date.");
      return;
    }
    setSaving(true);
    try {
      await createExamination(schedulePayload(newSchedule));
      setNewSchedule(emptySchedule);
      setShowScheduleForm(false);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to create exam schedule.");
    } finally {
      setSaving(false);
    }
  };

  const handleEditSchedule = async () => {
    if (!editingSchedule.name.trim() || !editingSchedule.courseId || !editingSchedule.date) {
      alert("Please enter exam name, select a course and date.");
      return;
    }
    setSaving(true);
    try {
      await updateExamination(editingSchedule._id, schedulePayload(editingSchedule));
      setEditingSchedule(null);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update exam schedule.");
    } finally {
      setSaving(false);
    }
  };

  // ================= MARKS ENTRY =================

  const selectedExam = examSchedules.find((e) => e._id === newMarks.examId);

  const handleAddMarks = async () => {
    if (!newMarks.studentRef || !newMarks.examId || newMarks.marksObtained === "") {
      alert("Please select a student, examination and enter marks.");
      return;
    }
    const exam = examSchedules.find((e) => e._id === newMarks.examId);
    if (!exam) return;

    setSaving(true);
    try {
      await createResult({
        student: newMarks.studentRef,
        course: exam.courseId,
        examination: newMarks.examId,
        marksObtained: Number(newMarks.marksObtained),
      });
      setNewMarks(emptyMarks);
      setShowMarksForm(false);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to save marks.");
    } finally {
      setSaving(false);
    }
  };

  const handleEditMarks = async () => {
    if (!editingMarks || editingMarks.marksObtained === "") {
      alert("Please enter marks.");
      return;
    }
    setSaving(true);
    try {
      await updateResult(editingMarks._id, {
        marksObtained: Number(editingMarks.marksObtained),
      });
      setEditingMarks(null);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update marks.");
    } finally {
      setSaving(false);
    }
  };

  // ================= RESULTS (aggregated per student) =================

  const results = useMemo(() => {
    const byStudent = {};
    marksEntries.forEach((r) => {
      const key = r.studentRef;
      if (!byStudent[key]) {
        byStudent[key] = {
          studentRef: key,
          studentName: r.studentName,
          studentCode: r.studentCode,
          course: r.studentCourse,
          semester: numberToYear(r.studentYear),
          obtainedMarks: 0,
          totalMarks: 0,
        };
      }
      byStudent[key].obtainedMarks += Number(r.marksObtained) || 0;
      byStudent[key].totalMarks += Number(r.totalMarks) || 0;
    });

    return Object.values(byStudent)
      .map((s) => ({
        ...s,
        percentage:
          s.totalMarks > 0
            ? ((s.obtainedMarks / s.totalMarks) * 100).toFixed(1)
            : "0.0",
        grade: calculateGrade(
          s.totalMarks > 0 ? (s.obtainedMarks / s.totalMarks) * 100 : 0
        ),
      }))
      .sort((a, b) => b.percentage - a.percentage)
      .map((s, i) => ({ ...s, rank: i + 1 }));
  }, [marksEntries]);

  // ================= DELETE HANDLER =================

  const deleteApis = {
    schedule: deleteExamination,
    marks: deleteResult,
  };

  const handleDelete = async () => {
    if (!deleteConfirmation || !deleteType) return;
    setSaving(true);
    try {
      await deleteApis[deleteType](deleteConfirmation._id);
      setDeleteConfirmation(null);
      setDeleteType("");
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete record.");
      setDeleteConfirmation(null);
      setDeleteType("");
    } finally {
      setSaving(false);
    }
  };

  const examOptions = examSchedules.map((e) => ({
    _id: e._id,
    label: `${e.name} — ${e.courseCode} (${e.totalMarks} marks)`,
    totalMarks: e.totalMarks,
  }));

  return (
    <div className="examinations-page">

      {/* HEADER */}
      <div className="examinations-header">
        <div>
          <span className="examinations-badge">EXAMINATION MANAGEMENT</span>
          <h1>Examinations</h1>
          <p>
            Manage exam schedules, marks entry and student results.
          </p>
        </div>
      </div>

      {/* ERROR */}
      {error && (
        <div
          style={{
            padding: "12px 16px",
            marginBottom: "16px",
            borderRadius: "10px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>{error}</span>
          <button
            onClick={loadAll}
            style={{
              background: "none",
              border: "none",
              color: "#b91c1c",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* TABS */}
      <div className="examinations-tabs">
        <button
          className={`examinations-tab ${activeTab === "schedule" ? "active" : ""}`}
          onClick={() => setActiveTab("schedule")}
        >
          Exam Schedule
        </button>
        <button
          className={`examinations-tab ${activeTab === "marks" ? "active" : ""}`}
          onClick={() => setActiveTab("marks")}
        >
          Marks Entry
        </button>
        <button
          className={`examinations-tab ${activeTab === "results" ? "active" : ""}`}
          onClick={() => setActiveTab("results")}
        >
          Results
        </button>
      </div>

      {/* ================= EXAM SCHEDULE TAB ================= */}
      {activeTab === "schedule" && (
        <div className="examinations-content">
          <div className="examinations-section-header">
            <h2>Exam Schedules</h2>
            <button
              className="examinations-add-btn"
              onClick={() => setShowScheduleForm(true)}
            >
              ＋ Add Schedule
            </button>
          </div>

          {showScheduleForm && (
            <div className="examinations-form-card">
              <h2>Add New Exam Schedule</h2>
              <div className="examinations-form-grid">
                <input
                  type="text"
                  placeholder="Exam Name"
                  value={newSchedule.name}
                  onChange={(e) => setNewSchedule({ ...newSchedule, name: e.target.value })}
                />
                <select
                  value={newSchedule.courseId}
                  onChange={(e) => setNewSchedule({ ...newSchedule, courseId: e.target.value })}
                >
                  <option value="">Select Course</option>
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} - {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newSchedule.examType}
                  onChange={(e) => setNewSchedule({ ...newSchedule, examType: e.target.value })}
                >
                  {EXAM_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <input
                  type="date"
                  placeholder="Exam Date"
                  value={newSchedule.date}
                  onChange={(e) => setNewSchedule({ ...newSchedule, date: e.target.value })}
                />
                <input
                  type="time"
                  placeholder="Start Time"
                  value={newSchedule.startTime}
                  onChange={(e) => setNewSchedule({ ...newSchedule, startTime: e.target.value })}
                />
                <input
                  type="time"
                  placeholder="End Time"
                  value={newSchedule.endTime}
                  onChange={(e) => setNewSchedule({ ...newSchedule, endTime: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Venue"
                  value={newSchedule.venue}
                  onChange={(e) => setNewSchedule({ ...newSchedule, venue: e.target.value })}
                />
                <select
                  value={newSchedule.status}
                  onChange={(e) => setNewSchedule({ ...newSchedule, status: e.target.value })}
                >
                  {EXAM_STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="examinations-form-actions">
                <button onClick={() => setShowScheduleForm(false)}>Cancel</button>
                <button onClick={handleAddSchedule} disabled={saving}>
                  {saving ? "Adding..." : "Add Schedule"}
                </button>
              </div>
            </div>
          )}

          {editingSchedule && (
            <div className="examinations-form-card">
              <h2>Edit Exam Schedule</h2>
              <div className="examinations-form-grid">
                <input
                  type="text"
                  placeholder="Exam Name"
                  value={editingSchedule.name}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, name: e.target.value })}
                />
                <select
                  value={editingSchedule.courseId}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, courseId: e.target.value })}
                >
                  <option value="">Select Course</option>
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} - {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={editingSchedule.examType}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, examType: e.target.value })}
                >
                  {EXAM_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <input
                  type="date"
                  placeholder="Exam Date"
                  value={editingSchedule.date}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, date: e.target.value })}
                />
                <input
                  type="time"
                  placeholder="Start Time"
                  value={editingSchedule.startTime}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, startTime: e.target.value })}
                />
                <input
                  type="time"
                  placeholder="End Time"
                  value={editingSchedule.endTime}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, endTime: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Venue"
                  value={editingSchedule.venue}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, venue: e.target.value })}
                />
                <select
                  value={editingSchedule.status}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, status: e.target.value })}
                >
                  {EXAM_STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="examinations-form-actions">
                <button onClick={() => setEditingSchedule(null)}>Cancel</button>
                <button onClick={handleEditSchedule} disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          )}

          <div className="examinations-table-card">
            <table className="examinations-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Exam Name</th>
                  <th>Course</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Venue</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {examSchedules.map((exam) => (
                  <tr key={exam._id}>
                    <td><strong>{exam.id}</strong></td>
                    <td>{exam.name}</td>
                    <td>
                      <div>
                        <strong>{exam.courseCode}</strong>
                        <small>{exam.courseName}</small>
                      </div>
                    </td>
                    <td>{exam.date}</td>
                    <td>{exam.startTime} - {exam.endTime}</td>
                    <td>{exam.venue}</td>
                    <td>
                      <span className={`status-badge ${exam.status === "Scheduled" ? "scheduled" : exam.status === "Completed" ? "completed" : "cancelled"}`}>
                        {exam.status}
                      </span>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button onClick={() => setEditingSchedule(exam)}>✏</button>
                        <button onClick={() => { setDeleteConfirmation(exam); setDeleteType("schedule"); }}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && examSchedules.length === 0 && (
                  <tr>
                    <td colSpan="8" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      No exam schedules yet. Add your first schedule.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan="8" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      Loading schedules...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= MARKS ENTRY TAB ================= */}
      {activeTab === "marks" && (
        <div className="examinations-content">
          <div className="examinations-section-header">
            <h2>Marks Entry</h2>
            <button
              className="examinations-add-btn"
              onClick={() => setShowMarksForm(true)}
            >
              ＋ Enter Marks
            </button>
          </div>

          {showMarksForm && (
            <div className="examinations-form-card">
              <h2>Enter Student Marks</h2>
              <div className="examinations-form-grid">
                <select
                  value={newMarks.studentRef}
                  onChange={(e) => setNewMarks({ ...newMarks, studentRef: e.target.value })}
                >
                  <option value="">Select Student</option>
                  {students.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.id})
                    </option>
                  ))}
                </select>
                <select
                  value={newMarks.examId}
                  onChange={(e) => setNewMarks({ ...newMarks, examId: e.target.value })}
                >
                  <option value="">Select Examination</option>
                  {examOptions.map((e) => (
                    <option key={e._id} value={e._id}>{e.label}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  placeholder={selectedExam ? `Marks Obtained (out of ${selectedExam.totalMarks})` : "Marks Obtained"}
                  value={newMarks.marksObtained}
                  onChange={(e) => setNewMarks({ ...newMarks, marksObtained: e.target.value })}
                />
                <div style={{ display: "flex", alignItems: "center", color: "#64748b", fontSize: "14px" }}>
                  {selectedExam
                    ? `Total: ${selectedExam.totalMarks} • Passing: ${selectedExam.passingMarks}`
                    : "Select an examination to see total marks"}
                </div>
              </div>
              <div className="examinations-form-actions">
                <button onClick={() => setShowMarksForm(false)}>Cancel</button>
                <button onClick={handleAddMarks} disabled={saving}>
                  {saving ? "Saving..." : "Save Marks"}
                </button>
              </div>
            </div>
          )}

          {editingMarks && (
            <div className="examinations-form-card">
              <h2>Edit Marks</h2>
              <div className="examinations-form-grid">
                <div>
                  <strong>{editingMarks.studentName}</strong>
                  <br />
                  <small>{editingMarks.courseCode} • {editingMarks.examName}</small>
                </div>
                <input
                  type="number"
                  min="0"
                  placeholder={`Marks Obtained (out of ${editingMarks.totalMarks})`}
                  value={editingMarks.marksObtained}
                  onChange={(e) => setEditingMarks({ ...editingMarks, marksObtained: e.target.value })}
                />
              </div>
              <div className="examinations-form-actions">
                <button onClick={() => setEditingMarks(null)}>Cancel</button>
                <button onClick={handleEditMarks} disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          )}

          <div className="examinations-table-card">
            <table className="examinations-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course</th>
                  <th>Exam Type</th>
                  <th>Marks</th>
                  <th>Grade</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {marksEntries.map((marks) => (
                  <tr key={marks._id}>
                    <td>
                      <div>
                        <strong>{marks.studentName}</strong>
                        <small>{marks.studentCode}</small>
                      </div>
                    </td>
                    <td>
                      <div>
                        <strong>{marks.courseCode}</strong>
                        <small>{marks.courseName}</small>
                      </div>
                    </td>
                    <td>{marks.examType}</td>
                    <td>
                      <strong>{marks.marksObtained}</strong> / {marks.totalMarks}
                    </td>
                    <td>
                      <span className={`grade-badge ${marks.grade.startsWith("A") ? "grade-a" : marks.grade.startsWith("B") ? "grade-b" : marks.grade === "F" ? "grade-f" : "grade-c"}`}>
                        {marks.grade}
                      </span>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button onClick={() => setEditingMarks(marks)}>✏</button>
                        <button onClick={() => { setDeleteConfirmation(marks); setDeleteType("marks"); }}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && marksEntries.length === 0 && (
                  <tr>
                    <td colSpan="6" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      No marks entered yet.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan="6" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      Loading marks...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= RESULTS TAB ================= */}
      {activeTab === "results" && (
        <div className="examinations-content">
          <div className="examinations-section-header">
            <h2>Student Results</h2>
          </div>

          <div className="examinations-table-card">
            <table className="examinations-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Student</th>
                  <th>Course</th>
                  <th>Semester</th>
                  <th>Marks</th>
                  <th>Percentage</th>
                  <th>Grade</th>
                </tr>
              </thead>
              <tbody>
                {results.map((result) => (
                  <tr key={result.studentRef}>
                    <td>
                      <span className="rank-badge">{result.rank}</span>
                    </td>
                    <td>
                      <div>
                        <strong>{result.studentName}</strong>
                        <small>{result.studentCode}</small>
                      </div>
                    </td>
                    <td>{result.course}</td>
                    <td>{result.semester}</td>
                    <td>
                      <strong>{result.obtainedMarks}</strong> / {result.totalMarks}
                    </td>
                    <td>
                      <strong>{result.percentage}%</strong>
                    </td>
                    <td>
                      <span className={`grade-badge ${result.grade.startsWith("A") ? "grade-a" : result.grade.startsWith("B") ? "grade-b" : result.grade === "F" ? "grade-f" : "grade-c"}`}>
                        {result.grade}
                      </span>
                    </td>
                  </tr>
                ))}
                {!loading && results.length === 0 && (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      No results yet. Enter marks in the Marks Entry tab.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      Loading results...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= DELETE CONFIRMATION MODAL ================= */}
      {deleteConfirmation && (
        <div className="examinations-modal-overlay">
          <div className="examinations-modal confirm-modal">
            <button
              className="examinations-modal-close"
              onClick={() => setDeleteConfirmation(null)}
            >
              ×
            </button>

            <div className="examinations-modal-avatar warning">
              !
            </div>

            <h2>Delete Record?</h2>
            <p className="examinations-modal-id">
              {deleteType === "schedule" ? deleteConfirmation.name : deleteConfirmation.studentName}
            </p>

            <p className="confirm-message">
              Are you sure you want to delete this record? This action cannot be undone.
            </p>

            <div className="examinations-form-actions">
              <button
                onClick={() => setDeleteConfirmation(null)}
              >
                Cancel
              </button>

              <button
                className="delete-btn"
                onClick={handleDelete}
                disabled={saving}
              >
                {saving ? "Deleting..." : "Delete"}
              </button>

            </div>

          </div>
        </div>
      )}
    </div>
  );
}

export default Examinations;
