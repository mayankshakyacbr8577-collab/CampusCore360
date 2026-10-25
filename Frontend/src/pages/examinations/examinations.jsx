import { useState } from "react";
import "./examinations.css";

function Examinations() {
  const [activeTab, setActiveTab] = useState("schedule");

  // Exam Schedules State
  const [examSchedules, setExamSchedules] = useState([
    {
      id: "EXM001",
      name: "Mid Semester Exam",
      courseCode: "CS101",
      courseName: "Introduction to Programming",
      date: "2026-11-15",
      startTime: "09:00",
      endTime: "12:00",
      venue: "Room 101",
      status: "Scheduled",
    },
    {
      id: "EXM002",
      name: "Mid Semester Exam",
      courseCode: "CS102",
      courseName: "Data Structures",
      date: "2026-11-16",
      startTime: "09:00",
      endTime: "12:00",
      venue: "Room 102",
      status: "Scheduled",
    },
  ]);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [newSchedule, setNewSchedule] = useState({
    name: "",
    courseCode: "",
    courseName: "",
    date: "",
    startTime: "",
    endTime: "",
    venue: "",
    status: "Scheduled",
  });

  // Marks Entry State
  const [marksEntries, setMarksEntries] = useState([
    {
      id: "MRK001",
      studentId: "STU001",
      studentName: "Mayank Shakya",
      courseCode: "CS101",
      courseName: "Introduction to Programming",
      examType: "Mid Semester",
      marksObtained: 85,
      totalMarks: 100,
      grade: "A",
    },
    {
      id: "MRK002",
      studentId: "STU002",
      studentName: "Ankit Kumar",
      courseCode: "CS101",
      courseName: "Introduction to Programming",
      examType: "Mid Semester",
      marksObtained: 72,
      totalMarks: 100,
      grade: "B",
    },
  ]);
  const [showMarksForm, setShowMarksForm] = useState(false);
  const [editingMarks, setEditingMarks] = useState(null);
  const [newMarks, setNewMarks] = useState({
    studentId: "",
    studentName: "",
    courseCode: "",
    courseName: "",
    examType: "Mid Semester",
    marksObtained: "",
    totalMarks: "100",
  });

  // Results State
  const [results, setResults] = useState([
    {
      id: "RES001",
      studentId: "STU001",
      studentName: "Mayank Shakya",
      course: "MCA",
      semester: "2nd Year",
      totalMarks: 450,
      obtainedMarks: 385,
      percentage: 85.6,
      grade: "A",
      rank: 1,
    },
    {
      id: "RES002",
      studentId: "STU002",
      studentName: "Ankit Kumar",
      course: "BCA",
      semester: "2nd Year",
      totalMarks: 450,
      obtainedMarks: 340,
      percentage: 75.6,
      grade: "B",
      rank: 2,
    },
  ]);

  // Delete Confirmation
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);
  const [deleteType, setDeleteType] = useState("");

  // ================= EXAM SCHEDULES =================

  const handleAddSchedule = () => {
    if (!newSchedule.name.trim() || !newSchedule.courseCode.trim() || !newSchedule.date) {
      alert("Please enter exam name, course code and date.");
      return;
    }
    const schedule = {
      id: `EXM${String(examSchedules.length + 1).padStart(3, "0")}`,
      ...newSchedule,
    };
    setExamSchedules([...examSchedules, schedule]);
    setNewSchedule({
      name: "",
      courseCode: "",
      courseName: "",
      date: "",
      startTime: "",
      endTime: "",
      venue: "",
      status: "Scheduled",
    });
    setShowScheduleForm(false);
  };

  const handleEditSchedule = () => {
    if (!editingSchedule.name.trim() || !editingSchedule.courseCode.trim() || !editingSchedule.date) {
      alert("Please enter exam name, course code and date.");
      return;
    }
    setExamSchedules(
      examSchedules.map((exam) =>
        exam.id === editingSchedule.id ? editingSchedule : exam
      )
    );
    setEditingSchedule(null);
  };

  // ================= MARKS ENTRY =================

  const calculateGrade = (marks, total) => {
    const percentage = (marks / total) * 100;
    if (percentage >= 90) return "A+";
    if (percentage >= 80) return "A";
    if (percentage >= 70) return "B+";
    if (percentage >= 60) return "B";
    if (percentage >= 50) return "C";
    if (percentage >= 40) return "D";
    return "F";
  };

  const handleAddMarks = () => {
    if (!newMarks.studentId.trim() || !newMarks.courseCode.trim() || !newMarks.marksObtained) {
      alert("Please enter student, course and marks.");
      return;
    }
    const marksEntry = {
      id: `MRK${String(marksEntries.length + 1).padStart(3, "0")}`,
      ...newMarks,
      marksObtained: parseFloat(newMarks.marksObtained),
      totalMarks: parseFloat(newMarks.totalMarks),
      grade: calculateGrade(parseFloat(newMarks.marksObtained), parseFloat(newMarks.totalMarks)),
    };
    setMarksEntries([...marksEntries, marksEntry]);
    setNewMarks({
      studentId: "",
      studentName: "",
      courseCode: "",
      courseName: "",
      examType: "Mid Semester",
      marksObtained: "",
      totalMarks: "100",
    });
    setShowMarksForm(false);
  };

  const handleEditMarks = () => {
    if (!editingMarks.studentId.trim() || !editingMarks.courseCode.trim() || !editingMarks.marksObtained) {
      alert("Please enter student, course and marks.");
      return;
    }
    setMarksEntries(
      marksEntries.map((marks) =>
        marks.id === editingMarks.id ? editingMarks : marks
      )
    );
    setEditingMarks(null);
  };

  // ================= DELETE HANDLER =================

  const handleDelete = () => {
    if (deleteType === "schedule") {
      setExamSchedules(examSchedules.filter((exam) => exam.id !== deleteConfirmation.id));
    } else if (deleteType === "marks") {
      setMarksEntries(marksEntries.filter((marks) => marks.id !== deleteConfirmation.id));
    }
    setDeleteConfirmation(null);
    setDeleteType("");
  };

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
                <input
                  type="text"
                  placeholder="Course Code (e.g., CS101)"
                  value={newSchedule.courseCode}
                  onChange={(e) => setNewSchedule({ ...newSchedule, courseCode: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Course Name"
                  value={newSchedule.courseName}
                  onChange={(e) => setNewSchedule({ ...newSchedule, courseName: e.target.value })}
                />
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
                  <option>Scheduled</option>
                  <option>Completed</option>
                  <option>Cancelled</option>
                </select>
              </div>
              <div className="examinations-form-actions">
                <button onClick={() => setShowScheduleForm(false)}>Cancel</button>
                <button onClick={handleAddSchedule}>Add Schedule</button>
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
                <input
                  type="text"
                  placeholder="Course Code"
                  value={editingSchedule.courseCode}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, courseCode: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Course Name"
                  value={editingSchedule.courseName}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, courseName: e.target.value })}
                />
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
                  <option>Scheduled</option>
                  <option>Completed</option>
                  <option>Cancelled</option>
                </select>
              </div>
              <div className="examinations-form-actions">
                <button onClick={() => setEditingSchedule(null)}>Cancel</button>
                <button onClick={handleEditSchedule}>Save Changes</button>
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
                  <tr key={exam.id}>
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
                <input
                  type="text"
                  placeholder="Student ID (e.g., STU001)"
                  value={newMarks.studentId}
                  onChange={(e) => setNewMarks({ ...newMarks, studentId: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Student Name"
                  value={newMarks.studentName}
                  onChange={(e) => setNewMarks({ ...newMarks, studentName: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Course Code"
                  value={newMarks.courseCode}
                  onChange={(e) => setNewMarks({ ...newMarks, courseCode: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Course Name"
                  value={newMarks.courseName}
                  onChange={(e) => setNewMarks({ ...newMarks, courseName: e.target.value })}
                />
                <select
                  value={newMarks.examType}
                  onChange={(e) => setNewMarks({ ...newMarks, examType: e.target.value })}
                >
                  <option>Mid Semester</option>
                  <option>End Semester</option>
                  <option>Practical</option>
                  <option>Assignment</option>
                </select>
                <input
                  type="number"
                  placeholder="Marks Obtained"
                  value={newMarks.marksObtained}
                  onChange={(e) => setNewMarks({ ...newMarks, marksObtained: e.target.value })}
                />
                <input
                  type="number"
                  placeholder="Total Marks"
                  value={newMarks.totalMarks}
                  onChange={(e) => setNewMarks({ ...newMarks, totalMarks: e.target.value })}
                />
              </div>
              <div className="examinations-form-actions">
                <button onClick={() => setShowMarksForm(false)}>Cancel</button>
                <button onClick={handleAddMarks}>Save Marks</button>
              </div>
            </div>
          )}

          {editingMarks && (
            <div className="examinations-form-card">
              <h2>Edit Marks</h2>
              <div className="examinations-form-grid">
                <input
                  type="text"
                  placeholder="Student ID"
                  value={editingMarks.studentId}
                  onChange={(e) => setEditingMarks({ ...editingMarks, studentId: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Student Name"
                  value={editingMarks.studentName}
                  onChange={(e) => setEditingMarks({ ...editingMarks, studentName: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Course Code"
                  value={editingMarks.courseCode}
                  onChange={(e) => setEditingMarks({ ...editingMarks, courseCode: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Course Name"
                  value={editingMarks.courseName}
                  onChange={(e) => setEditingMarks({ ...editingMarks, courseName: e.target.value })}
                />
                <select
                  value={editingMarks.examType}
                  onChange={(e) => setEditingMarks({ ...editingMarks, examType: e.target.value })}
                >
                  <option>Mid Semester</option>
                  <option>End Semester</option>
                  <option>Practical</option>
                  <option>Assignment</option>
                </select>
                <input
                  type="number"
                  placeholder="Marks Obtained"
                  value={editingMarks.marksObtained}
                  onChange={(e) => setEditingMarks({ ...editingMarks, marksObtained: e.target.value })}
                />
                <input
                  type="number"
                  placeholder="Total Marks"
                  value={editingMarks.totalMarks}
                  onChange={(e) => setEditingMarks({ ...editingMarks, totalMarks: e.target.value })}
                />
              </div>
              <div className="examinations-form-actions">
                <button onClick={() => setEditingMarks(null)}>Cancel</button>
                <button onClick={handleEditMarks}>Save Changes</button>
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
                  <tr key={marks.id}>
                    <td>
                      <div>
                        <strong>{marks.studentName}</strong>
                        <small>{marks.studentId}</small>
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
                  <tr key={result.id}>
                    <td>
                      <span className="rank-badge">{result.rank}</span>
                    </td>
                    <td>
                      <div>
                        <strong>{result.studentName}</strong>
                        <small>{result.studentId}</small>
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
              >
                Delete
              </button>

            </div>

          </div>
        </div>
      )}
    </div>
  );
}

export default Examinations;
