import { useState } from "react";
import "./reports.css";

function Reports() {
  const [activeTab, setActiveTab] = useState("students");

  // Student Reports State
  const [studentReports, setStudentReports] = useState([
    {
      id: "STU001",
      name: "Mayank Shakya",
      email: "mayank@campuscore360.com",
      course: "MCA",
      year: "2nd Year",
      status: "Active",
      attendance: 92.5,
      averageMarks: 85.6,
      grade: "A",
    },
    {
      id: "STU002",
      name: "Ankit Kumar",
      email: "ankit@campuscore360.com",
      course: "BCA",
      year: "2nd Year",
      status: "Active",
      attendance: 88.2,
      averageMarks: 75.4,
      grade: "B",
    },
    {
      id: "STU003",
      name: "Priya Singh",
      email: "priya@campuscore360.com",
      course: "MCA",
      year: "2nd Year",
      status: "Active",
      attendance: 95.8,
      averageMarks: 91.2,
      grade: "A+",
    },
  ]);

  // Attendance Reports State
  const [attendanceReports, setAttendanceReports] = useState([
    {
      id: "ATT001",
      courseCode: "CS101",
      courseName: "Introduction to Programming",
      date: "2026-10-22",
      totalStudents: 3,
      present: 2,
      absent: 1,
      percentage: 66.7,
    },
    {
      id: "ATT002",
      courseCode: "CS102",
      courseName: "Data Structures",
      date: "2026-10-21",
      totalStudents: 3,
      present: 3,
      absent: 0,
      percentage: 100,
    },
  ]);

  // Exam Reports State
  const [examReports, setExamReports] = useState([
    {
      id: "EXM001",
      examName: "Mid Semester Exam",
      courseCode: "CS101",
      courseName: "Introduction to Programming",
      date: "2026-11-15",
      totalStudents: 3,
      passed: 2,
      failed: 1,
      averageMarks: 78.5,
      highestMarks: 92,
      lowestMarks: 65,
    },
    {
      id: "EXM002",
      examName: "Mid Semester Exam",
      courseCode: "CS102",
      courseName: "Data Structures",
      date: "2026-11-16",
      totalStudents: 3,
      passed: 3,
      failed: 0,
      averageMarks: 85.2,
      highestMarks: 95,
      lowestMarks: 72,
    },
  ]);

  // Filter States
  const [studentFilter, setStudentFilter] = useState("All Courses");
  const [attendanceFilter, setAttendanceFilter] = useState("All Courses");
  const [examFilter, setExamFilter] = useState("All Courses");

  // Filtered Data
  const filteredStudentReports = studentReports.filter((student) =>
    studentFilter === "All Courses" || student.course === studentFilter
  );

  const filteredAttendanceReports = attendanceReports.filter((report) =>
    attendanceFilter === "All Courses" || report.courseCode === attendanceFilter
  );

  const filteredExamReports = examReports.filter((report) =>
    examFilter === "All Courses" || report.courseCode === examFilter
  );

  return (
    <div className="reports-page">

      {/* HEADER */}
      <div className="reports-header">
        <div>
          <span className="reports-badge">REPORTS & ANALYTICS</span>
          <h1>Reports</h1>
          <p>
            Generate and view comprehensive campus management reports.
          </p>
        </div>
      </div>

      {/* TABS */}
      <div className="reports-tabs">
        <button
          className={`reports-tab ${activeTab === "students" ? "active" : ""}`}
          onClick={() => setActiveTab("students")}
        >
          Student Reports
        </button>
        <button
          className={`reports-tab ${activeTab === "attendance" ? "active" : ""}`}
          onClick={() => setActiveTab("attendance")}
        >
          Attendance Reports
        </button>
        <button
          className={`reports-tab ${activeTab === "exams" ? "active" : ""}`}
          onClick={() => setActiveTab("exams")}
        >
          Exam Reports
        </button>
      </div>

      {/* ================= STUDENT REPORTS TAB ================= */}
      {activeTab === "students" && (
        <div className="reports-content">
          <div className="reports-section-header">
            <h2>Student Performance Reports</h2>
            <button
              className="reports-export-btn"
              onClick={() => alert("Export functionality coming soon with backend integration")}
            >
              📥 Export CSV
            </button>
          </div>

          <div className="reports-toolbar">
            <label>Filter by Course:</label>
            <select
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
            >
              <option>All Courses</option>
              <option>MCA</option>
              <option>BCA</option>
              <option>B.Tech</option>
            </select>
          </div>

          <div className="reports-table-card">
            <table className="reports-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course</th>
                  <th>Year</th>
                  <th>Status</th>
                  <th>Attendance %</th>
                  <th>Avg Marks</th>
                  <th>Grade</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudentReports.map((student) => (
                  <tr key={student.id}>
                    <td>
                      <div>
                        <strong>{student.name}</strong>
                        <small>{student.email}</small>
                      </div>
                    </td>
                    <td>{student.course}</td>
                    <td>{student.year}</td>
                    <td>
                      <span className={`status-badge ${student.status === "Active" ? "active" : "inactive"}`}>
                        {student.status}
                      </span>
                    </td>
                    <td>
                      <span className="percentage-badge">
                        {student.attendance}%
                      </span>
                    </td>
                    <td>
                      <strong>{student.averageMarks}</strong>
                    </td>
                    <td>
                      <span className={`grade-badge ${student.grade.startsWith("A") ? "grade-a" : student.grade.startsWith("B") ? "grade-b" : "grade-c"}`}>
                        {student.grade}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Summary Cards */}
          <div className="reports-summary-grid">
            <div className="reports-summary-card">
              <div className="summary-icon blue">♙</div>
              <div>
                <strong>{filteredStudentReports.length}</strong>
                <span>Total Students</span>
              </div>
            </div>
            <div className="reports-summary-card">
              <div className="summary-icon green">✓</div>
              <div>
                <strong>
                  {(filteredStudentReports.reduce((acc, s) => acc + s.attendance, 0) / filteredStudentReports.length).toFixed(1)}%
                </strong>
                <span>Avg Attendance</span>
              </div>
            </div>
            <div className="reports-summary-card">
              <div className="summary-icon orange">▣</div>
              <div>
                <strong>
                  {(filteredStudentReports.reduce((acc, s) => acc + s.averageMarks, 0) / filteredStudentReports.length).toFixed(1)}
                </strong>
                <span>Avg Marks</span>
              </div>
            </div>
            <div className="reports-summary-card">
              <div className="summary-icon purple">A+</div>
              <div>
                <strong>
                  {filteredStudentReports.filter(s => s.grade.startsWith("A")).length}
                </strong>
                <span>A Grade Students</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= ATTENDANCE REPORTS TAB ================= */}
      {activeTab === "attendance" && (
        <div className="reports-content">
          <div className="reports-section-header">
            <h2>Attendance Reports</h2>
            <button
              className="reports-export-btn"
              onClick={() => alert("Export functionality coming soon with backend integration")}
            >
              📥 Export CSV
            </button>
          </div>

          <div className="reports-toolbar">
            <label>Filter by Course:</label>
            <select
              value={attendanceFilter}
              onChange={(e) => setAttendanceFilter(e.target.value)}
            >
              <option>All Courses</option>
              <option>CS101</option>
              <option>CS102</option>
              <option>EC101</option>
            </select>
          </div>

          <div className="reports-table-card">
            <table className="reports-table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Date</th>
                  <th>Total Students</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Attendance %</th>
                </tr>
              </thead>
              <tbody>
                {filteredAttendanceReports.map((report) => (
                  <tr key={report.id}>
                    <td>
                      <div>
                        <strong>{report.courseCode}</strong>
                        <small>{report.courseName}</small>
                      </div>
                    </td>
                    <td>{report.date}</td>
                    <td>{report.totalStudents}</td>
                    <td>
                      <span className="present-badge">{report.present}</span>
                    </td>
                    <td>
                      <span className="absent-badge">{report.absent}</span>
                    </td>
                    <td>
                      <span className={`percentage-badge ${report.percentage >= 75 ? "good" : "poor"}`}>
                        {report.percentage}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Summary Cards */}
          <div className="reports-summary-grid">
            <div className="reports-summary-card">
              <div className="summary-icon blue">📊</div>
              <div>
                <strong>{filteredAttendanceReports.length}</strong>
                <span>Total Records</span>
              </div>
            </div>
            <div className="reports-summary-card">
              <div className="summary-icon green">✓</div>
              <div>
                <strong>
                  {filteredAttendanceReports.reduce((acc, r) => acc + r.present, 0)}
                </strong>
                <span>Total Present</span>
              </div>
            </div>
            <div className="reports-summary-card">
              <div className="summary-icon red">✗</div>
              <div>
                <strong>
                  {filteredAttendanceReports.reduce((acc, r) => acc + r.absent, 0)}
                </strong>
                <span>Total Absent</span>
              </div>
            </div>
            <div className="reports-summary-card">
              <div className="summary-icon orange">%</div>
              <div>
                <strong>
                  {(filteredAttendanceReports.reduce((acc, r) => acc + r.percentage, 0) / filteredAttendanceReports.length).toFixed(1)}%
                </strong>
                <span>Avg Attendance</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= EXAM REPORTS TAB ================= */}
      {activeTab === "exams" && (
        <div className="reports-content">
          <div className="reports-section-header">
            <h2>Examination Reports</h2>
            <button
              className="reports-export-btn"
              onClick={() => alert("Export functionality coming soon with backend integration")}
            >
              📥 Export CSV
            </button>
          </div>

          <div className="reports-toolbar">
            <label>Filter by Course:</label>
            <select
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value)}
            >
              <option>All Courses</option>
              <option>CS101</option>
              <option>CS102</option>
              <option>EC101</option>
            </select>
          </div>

          <div className="reports-table-card">
            <table className="reports-table">
              <thead>
                <tr>
                  <th>Exam</th>
                  <th>Course</th>
                  <th>Date</th>
                  <th>Total Students</th>
                  <th>Passed</th>
                  <th>Failed</th>
                  <th>Avg Marks</th>
                  <th>Highest</th>
                  <th>Lowest</th>
                </tr>
              </thead>
              <tbody>
                {filteredExamReports.map((report) => (
                  <tr key={report.id}>
                    <td>
                      <div>
                        <strong>{report.examName}</strong>
                      </div>
                    </td>
                    <td>
                      <div>
                        <strong>{report.courseCode}</strong>
                        <small>{report.courseName}</small>
                      </div>
                    </td>
                    <td>{report.date}</td>
                    <td>{report.totalStudents}</td>
                    <td>
                      <span className="pass-badge">{report.passed}</span>
                    </td>
                    <td>
                      <span className="fail-badge">{report.failed}</span>
                    </td>
                    <td>
                      <strong>{report.averageMarks}</strong>
                    </td>
                    <td>
                      <span className="highest-badge">{report.highestMarks}</span>
                    </td>
                    <td>
                      <span className="lowest-badge">{report.lowestMarks}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Summary Cards */}
          <div className="reports-summary-grid">
            <div className="reports-summary-card">
              <div className="summary-icon blue">▤</div>
              <div>
                <strong>{filteredExamReports.length}</strong>
                <span>Total Exams</span>
              </div>
            </div>
            <div className="reports-summary-card">
              <div className="summary-icon green">✓</div>
              <div>
                <strong>
                  {filteredExamReports.reduce((acc, r) => acc + r.passed, 0)}
                </strong>
                <span>Total Passed</span>
              </div>
            </div>
            <div className="reports-summary-card">
              <div className="summary-icon red">✗</div>
              <div>
                <strong>
                  {filteredExamReports.reduce((acc, r) => acc + r.failed, 0)}
                </strong>
                <span>Total Failed</span>
              </div>
            </div>
            <div className="reports-summary-card">
              <div className="summary-icon orange">%</div>
              <div>
                <strong>
                  {filteredExamReports.length > 0
                    ? ((filteredExamReports.reduce((acc, r) => acc + r.passed, 0) / filteredExamReports.reduce((acc, r) => acc + r.totalStudents, 0)) * 100).toFixed(1)
                    : 0}%
                </strong>
                <span>Pass Rate</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Reports;
