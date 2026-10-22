import { useState } from "react";
import "./attendance.css";

function Attendance() {
  const [selectedCourse, setSelectedCourse] = useState("All Courses");
  const [selectedDate, setSelectedDate] = useState("2026-10-22");
  const [showMarking, setShowMarking] = useState(false);
  const [markingCourse, setMarkingCourse] = useState("");
  const [markingDate, setMarkingDate] = useState(new Date().toISOString().split('T')[0]);

  // Sample attendance data
  const [attendanceRecords, setAttendanceRecords] = useState([
    {
      id: "ATT001",
      studentId: "STU001",
      studentName: "Mayank Shakya",
      courseCode: "CS101",
      courseName: "Introduction to Programming",
      date: "2026-10-22",
      status: "Present",
    },
    {
      id: "ATT002",
      studentId: "STU002",
      studentName: "Ankit Kumar",
      courseCode: "CS101",
      courseName: "Introduction to Programming",
      date: "2026-10-22",
      status: "Present",
    },
    {
      id: "ATT003",
      studentId: "STU003",
      studentName: "Priya Singh",
      courseCode: "CS101",
      courseName: "Introduction to Programming",
      date: "2026-10-22",
      status: "Absent",
    },
    {
      id: "ATT004",
      studentId: "STU001",
      studentName: "Mayank Shakya",
      courseCode: "CS102",
      courseName: "Data Structures",
      date: "2026-10-21",
      status: "Present",
    },
  ]);

  // Sample students for marking attendance
  const [students] = useState([
    { id: "STU001", name: "Mayank Shakya", course: "MCA", year: "2nd Year" },
    { id: "STU002", name: "Ankit Kumar", course: "BCA", year: "2nd Year" },
    { id: "STU003", name: "Priya Singh", course: "MCA", year: "2nd Year" },
    { id: "STU004", name: "Babulal Yadav", course: "B.Tech", year: "3rd Year" },
  ]);

  // Attendance marking state
  const [attendanceMarking, setAttendanceMarking] = useState({});

  const courses = [
    { id: "CS101", code: "CS101", name: "Introduction to Programming" },
    { id: "CS102", code: "CS102", name: "Data Structures" },
    { id: "EC101", code: "EC101", name: "Digital Electronics" },
    { id: "MA101", code: "MA101", name: "Calculus" },
  ];

  const filteredAttendance = attendanceRecords.filter((record) => {
    const matchesCourse =
      selectedCourse === "All Courses" ||
      record.courseCode === selectedCourse;

    const matchesDate = record.date === selectedDate;

    return matchesCourse && matchesDate;
  });

  const handleMarkAttendance = () => {
    const newRecords = students.map((student) => {
      const status = attendanceMarking[student.id] || "Present";
      const course = courses.find((c) => c.code === markingCourse);
      return {
        id: `ATT${String(attendanceRecords.length + 1).padStart(3, "0")}`,
        studentId: student.id,
        studentName: student.name,
        courseCode: markingCourse,
        courseName: course ? course.name : "",
        date: markingDate,
        status: status,
      };
    });

    setAttendanceRecords([...attendanceRecords, ...newRecords]);
    setAttendanceMarking({});
    setMarkingCourse("");
    setMarkingDate(new Date().toISOString().split('T')[0]);
    setShowMarking(false);
  };

  const calculateAttendancePercentage = (studentId) => {
    const studentRecords = attendanceRecords.filter(
      (r) => r.studentId === studentId
    );
    if (studentRecords.length === 0) return 0;
    const presentCount = studentRecords.filter((r) => r.status === "Present").length;
    return ((presentCount / studentRecords.length) * 100).toFixed(1);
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
                  <option key={course.id} value={course.code}>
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
                  <tr key={student.id}>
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
                            attendanceMarking[student.id] === "Present" ? "active" : ""
                          }`}
                          onClick={() =>
                            setAttendanceMarking({
                              ...attendanceMarking,
                              [student.id]: "Present",
                            })
                          }
                        >
                          ✓ Present
                        </button>
                        <button
                          className={`attendance-btn absent ${
                            attendanceMarking[student.id] === "Absent" ? "active" : ""
                          }`}
                          onClick={() =>
                            setAttendanceMarking({
                              ...attendanceMarking,
                              [student.id]: "Absent",
                            })
                          }
                        >
                          ✗ Absent
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="attendance-marking-actions">
            <button onClick={() => setShowMarking(false)}>Cancel</button>
            <button onClick={handleMarkAttendance}>Save Attendance</button>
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
              <option key={course.id} value={course.code}>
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

                <tr key={record.id}>

                  <td>
                    <div className="student-info">
                      <span className="student-avatar">{record.studentName.charAt(0)}</span>
                      <div>
                        <strong>{record.studentName}</strong>
                        <small>{record.studentId}</small>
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
                    <span className="attendance-percentage">
                      {calculateAttendancePercentage(record.studentId)}%
                    </span>
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {filteredAttendance.length === 0 && (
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
              <strong>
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
