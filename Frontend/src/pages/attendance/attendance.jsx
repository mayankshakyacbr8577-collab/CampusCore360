import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getAttendance,
  markAttendance,
} from "../../services/attendanceService";
import { getCourses } from "../../services/courseService";
import { getStudents } from "../../services/studentService";
import { getMyFaculty } from "../../services/facultyService";
import { attPctClass } from "../../utils/attendanceColors";
import "./attendance.css";

const toDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return isNaN(date) ? "" : date.toISOString().slice(0, 10);
};

const today = () => new Date().toISOString().split("T")[0];

const numberToYear = (num) => {
  const map = { 1: "1st Year", 2: "2nd Year", 3: "3rd Year", 4: "4th Year" };
  return map[num] || "";
};

// Map API attendance record (populated) to UI shape
const mapRecord = (r) => ({
  _id: r._id,
  studentId: r.student?._id || "",
  studentName: r.student?.name || "Unknown",
  studentCode: r.student?.studentId || "",
  courseId: r.course?._id || "",
  courseCode: r.course?.courseCode || "",
  courseName: r.course?.name || "",
  date: toDateInput(r.date),
  status: r.status,
});

function Attendance() {
  const { user } = useAuth();
  const isFaculty = user?.role === "faculty";
  const [selectedCourse, setSelectedCourse] = useState("All Courses");
  const [selectedDate, setSelectedDate] = useState(today());
  const [showMarking, setShowMarking] = useState(false);
  const [markingCourse, setMarkingCourse] = useState("");
  const [markingDate, setMarkingDate] = useState(today());

  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Attendance marking state: { [studentId]: "Present" | "Absent" }
  const [attendanceMarking, setAttendanceMarking] = useState({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [coursesData, studentsData, attendanceData] = await Promise.all([
        getCourses(),
        getStudents(),
        getAttendance(),
      ]);

      // Faculty only sees/marks their assigned courses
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
          year: numberToYear(s.year),
        }))
      );

      setAttendanceRecords((attendanceData.data || []).map(mapRecord));
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load attendance data."
      );
    } finally {
      setLoading(false);
    }
  }, [isFaculty]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredAttendance = attendanceRecords.filter((record) => {
    const matchesCourse =
      selectedCourse === "All Courses" ||
      record.courseCode === selectedCourse;

    const matchesDate = record.date === selectedDate;

    return matchesCourse && matchesDate;
  });

  // Per-student attendance percentage across ALL loaded records
  const attendancePercentages = useMemo(() => {
    const stats = {};
    attendanceRecords.forEach((r) => {
      if (!stats[r.studentId]) {
        stats[r.studentId] = { total: 0, present: 0 };
      }
      stats[r.studentId].total += 1;
      if (r.status === "Present") {
        stats[r.studentId].present += 1;
      }
    });
    const result = {};
    Object.keys(stats).forEach((id) => {
      result[id] =
        stats[id].total > 0
          ? ((stats[id].present / stats[id].total) * 100).toFixed(1)
          : "0.0";
    });
    return result;
  }, [attendanceRecords]);

  const handleMarkAttendance = async () => {
    if (!markingCourse) {
      alert("Please select a course.");
      return;
    }
    if (!markingDate) {
      alert("Please select a date.");
      return;
    }
    if (students.length === 0) {
      alert("No students available to mark attendance for.");
      return;
    }

    const attendanceData = students.map((student) => ({
      studentId: student._id,
      status: attendanceMarking[student._id] || "Present",
    }));

    setSaving(true);
    try {
      await markAttendance({
        course: markingCourse,
        date: markingDate,
        attendanceData,
      });

      setAttendanceMarking({});
      setMarkingCourse("");
      setMarkingDate(today());
      setShowMarking(false);
      await loadAll();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to save attendance."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="attendance-page">

      {/* HEADER */}
      <div className="attendance-header">
        <div>
          <span className="attendance-badge">ATTENDANCE MANAGEMENT</span>
          <h1>Attendance</h1>
          <p>
            Track and manage student attendance by course and date.
          </p>
        </div>

        <button
          className="attendance-add-btn"
          onClick={() => setShowMarking(true)}
        >
          📝 Mark Attendance
        </button>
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

      {/* MARKING PANEL */}
      {showMarking && (
        <div className="attendance-marking-card">

          <h2>Mark Attendance</h2>

          <div className="attendance-marking-filters">
            <div>
              <label>Course</label>
              <select
                value={markingCourse}
                onChange={(e) => setMarkingCourse(e.target.value)}
              >
                <option value="">Select Course</option>
                {courses.map((course) => (
                  <option key={course._id} value={course._id}>
                    {course.code} - {course.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>Date</label>
              <input
                type="date"
                value={markingDate}
                onChange={(e) => setMarkingDate(e.target.value)}
              />
            </div>
          </div>

          <div className="attendance-students-list">
            <table className="attendance-marking-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student._id}>
                    <td>
                      <div className="student-info">
                        <span className="student-avatar">{student.name.charAt(0)}</span>
                        <div>
                          <strong>{student.name}</strong>
                          <small>{student.course} • {student.year}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="attendance-toggle">
                        <button
                          className={`attendance-btn present ${
                            (attendanceMarking[student._id] || "Present") === "Present" ? "active" : ""
                          }`}
                          onClick={() =>
                            setAttendanceMarking({
                              ...attendanceMarking,
                              [student._id]: "Present",
                            })
                          }
                        >
                          ✓ Present
                        </button>
                        <button
                          className={`attendance-btn absent ${
                            attendanceMarking[student._id] === "Absent" ? "active" : ""
                          }`}
                          onClick={() =>
                            setAttendanceMarking({
                              ...attendanceMarking,
                              [student._id]: "Absent",
                            })
                          }
                        >
                          ✗ Absent
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && students.length === 0 && (
                  <tr>
                    <td colSpan="2" style={{ textAlign: "center", padding: "16px", color: "#94a3b8" }}>
                      No students found. Add students first.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="attendance-marking-actions">
            <button onClick={() => setShowMarking(false)}>Cancel</button>
            <button onClick={handleMarkAttendance} disabled={saving}>
              {saving ? "Saving..." : "Save Attendance"}
            </button>
          </div>

        </div>
      )}

      {/* FILTERS */}
      <div className="attendance-toolbar">

        <div className="attendance-filter-group">
          <label>Course:</label>
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
          >
            <option>All Courses</option>
            {courses.map((course) => (
              <option key={course._id} value={course.code}>
                {course.name}
              </option>
            ))}
          </select>
        </div>

        <div className="attendance-filter-group">
          <label>Date:</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>

      </div>

      {/* ATTENDANCE TABLE */}
      <div className="attendance-card">

        <div className="attendance-card-header">
          <div>
            <h2>Attendance Records</h2>
            <p>
              {filteredAttendance.length} records found
            </p>
          </div>
        </div>

        <div className="attendance-table-wrapper">

          <table className="attendance-table">

            <thead>
              <tr>
                <th>Student</th>
                <th>Course</th>
                <th>Date</th>
                <th>Status</th>
                <th>Attendance %</th>
              </tr>
            </thead>

            <tbody>

              {filteredAttendance.map((record) => (

                <tr key={record._id}>

                  <td>
                    <div className="student-info">
                      <span className="student-avatar">{record.studentName.charAt(0)}</span>
                      <div>
                        <strong>{record.studentName}</strong>
                        <small>{record.studentCode}</small>
                      </div>
                    </div>
                  </td>

                  <td>{record.courseName}</td>

                  <td>{record.date}</td>

                  <td>
                    <span
                      className={`attendance-status ${
                        record.status === "Present" ? "present" : "absent"
                      }`}
                    >
                      {record.status}
                    </span>
                  </td>

                  <td>
                    <span className={`attendance-percentage ${attPctClass(attendancePercentages[record.studentId] || 0)}`}>
                      {attendancePercentages[record.studentId] || "0.0"}%
                    </span>
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {!loading && filteredAttendance.length === 0 && (
          <div className="attendance-empty-state">
            <div className="empty-icon">📊</div>
            <h3>No Attendance Records Found</h3>
            <p>
              No attendance records found for the selected course and date.
            </p>
            <button
              className="attendance-add-btn"
              onClick={() => setShowMarking(true)}
            >
              📝 Mark Attendance
            </button>
          </div>
        )}

        {loading && (
          <div className="attendance-empty-state">
            <div className="empty-icon">⏳</div>
            <h3>Loading Attendance...</h3>
            <p>Fetching records from the server.</p>
          </div>
        )}

      </div>

      {/* ATTENDANCE SUMMARY */}
      <div className="attendance-summary-card">

        <h2>Attendance Summary</h2>

        <div className="attendance-summary-grid">

          <div className="summary-item">
            <div className="summary-icon present">✓</div>
            <div>
              <strong>
                {attendanceRecords.filter((r) => r.status === "Present").length}
              </strong>
              <span>Present</span>
            </div>
          </div>

          <div className="summary-item">
            <div className="summary-icon absent">✗</div>
            <div>
              <strong>
                {attendanceRecords.filter((r) => r.status === "Absent").length}
              </strong>
              <span>Absent</span>
            </div>
          </div>

          <div className="summary-item">
            <div className="summary-icon total">📊</div>
            <div>
              <strong>{attendanceRecords.length}</strong>
              <span>Total Records</span>
            </div>
          </div>

          <div className="summary-item">
            <div className="summary-icon percentage">%</div>
            <div>
              <strong className={attPctClass(attendanceRecords.length > 0
                ? ((attendanceRecords.filter((r) => r.status === "Present").length / attendanceRecords.length) * 100).toFixed(1)
                : 0)}>
                {attendanceRecords.length > 0
                  ? ((attendanceRecords.filter((r) => r.status === "Present").length / attendanceRecords.length) * 100).toFixed(1)
                  : 0}%
              </strong>
              <span>Overall Attendance</span>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}

export default Attendance;
