import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getStudentReports,
  getAttendanceReports,
  getExaminationReports,
} from "../../services/reportService";
import "./reports.css";

const toDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return isNaN(date) ? "" : date.toISOString().slice(0, 10);
};

const numberToYear = (num) => {
  const map = { 1: "1st Year", 2: "2nd Year", 3: "3rd Year", 4: "4th Year" };
  return map[num] || "";
};

const gradeFromPercentage = (pct) => {
  const n = parseFloat(pct) || 0;
  if (n >= 90) return "A+";
  if (n >= 80) return "A";
  if (n >= 70) return "B+";
  if (n >= 60) return "B";
  if (n >= 50) return "C";
  if (n >= 40) return "D";
  return "F";
};

const gradeBadgeClass = (grade) =>
  grade.startsWith("A") ? "grade-a" : grade.startsWith("B") ? "grade-b" : grade === "F" ? "grade-f" : "grade-c";

const downloadCsv = (filename, headers, rows) => {
  const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

function Reports() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [activeTab, setActiveTab] = useState(isAdmin ? "students" : "attendance");

  const [studentReports, setStudentReports] = useState([]);
  const [attendanceReports, setAttendanceReports] = useState([]);
  const [examReports, setExamReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filter States
  const [studentFilter, setStudentFilter] = useState("All Courses");
  const [attendanceFilter, setAttendanceFilter] = useState("All Courses");
  const [examFilter, setExamFilter] = useState("All Courses");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // Institution-wide student report is admin-only; faculty get scoped attendance/exam reports
      const [studentsRes, attendanceRes, examsRes] = await Promise.all([
        isAdmin ? getStudentReports() : Promise.resolve({ data: [] }),
        getAttendanceReports(),
        getExaminationReports(),
      ]);

      // ---- Student reports ----
      setStudentReports(
        (studentsRes.data || []).map((r) => {
          const avg = parseFloat(r.results?.averagePercentage) || 0;
          return {
            id: r.student?.studentId || "",
            name: r.student?.name || "",
            email: r.student?.email || "",
            course: r.student?.course || "",
            year: numberToYear(r.student?.year),
            status: r.student?.status || "Active",
            attendance: parseFloat(r.attendance?.percentage) || 0,
            averageMarks: avg,
            grade: gradeFromPercentage(avg),
          };
        })
      );

      // ---- Attendance reports: group raw records by course + date ----
      const attGroups = {};
      (attendanceRes.data || []).forEach((rec) => {
        const courseCode = rec.course?.courseCode || "";
        const date = toDateInput(rec.date);
        const key = `${rec.course?._id || courseCode}-${date}`;
        if (!attGroups[key]) {
          attGroups[key] = {
            id: key,
            courseCode,
            courseName: rec.course?.name || "",
            date,
            totalStudents: 0,
            present: 0,
            absent: 0,
          };
        }
        attGroups[key].totalStudents += 1;
        if (rec.status === "Present") {
          attGroups[key].present += 1;
        } else {
          attGroups[key].absent += 1;
        }
      });
      setAttendanceReports(
        Object.values(attGroups)
          .map((g) => ({
            ...g,
            percentage:
              g.totalStudents > 0
                ? ((g.present / g.totalStudents) * 100).toFixed(1)
                : "0.0",
          }))
          .sort((a, b) => (a.date < b.date ? 1 : -1))
      );

      // ---- Exam reports: group results by examination ----
      const examGroups = {};
      (examsRes.data || []).forEach((res) => {
        const examId = res.examination?._id || "";
        if (!examId) return;
        if (!examGroups[examId]) {
          examGroups[examId] = {
            id: examId,
            examName: res.examination?.name || "",
            examType: res.examination?.examType || "",
            courseCode: res.course?.courseCode || "",
            courseName: res.course?.name || "",
            date: toDateInput(res.examination?.date),
            totalStudents: 0,
            passed: 0,
            failed: 0,
            pctSum: 0,
            highestMarks: 0,
            lowestMarks: 100,
          };
        }
        const g = examGroups[examId];
        const pct = parseFloat(res.percentage) || 0;
        g.totalStudents += 1;
        if (res.status === "Pass") g.passed += 1;
        else g.failed += 1;
        g.pctSum += pct;
        if (pct > g.highestMarks) g.highestMarks = pct;
        if (pct < g.lowestMarks) g.lowestMarks = pct;
      });
      setExamReports(
        Object.values(examGroups).map((g) => ({
          ...g,
          averageMarks:
            g.totalStudents > 0 ? (g.pctSum / g.totalStudents).toFixed(1) : "0.0",
        }))
      );
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load reports.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Filter options derived from real data
  const studentCourseOptions = useMemo(
    () => [...new Set(studentReports.map((s) => s.course).filter(Boolean))],
    [studentReports]
  );
  const courseCodeOptions = useMemo(
    () => [...new Set([...attendanceReports, ...examReports].map((r) => r.courseCode).filter(Boolean))],
    [attendanceReports, examReports]
  );

  // Filtered Data
  const filteredStudentReports = studentReports.filter(
    (student) => studentFilter === "All Courses" || student.course === studentFilter
  );

  const filteredAttendanceReports = attendanceReports.filter(
    (report) => attendanceFilter === "All Courses" || report.courseCode === attendanceFilter
  );

  const filteredExamReports = examReports.filter(
    (report) => examFilter === "All Courses" || report.courseCode === examFilter
  );

  // Export handlers
  const exportStudents = () =>
    downloadCsv(
      "student_reports.csv",
      ["Student ID", "Name", "Email", "Course", "Year", "Status", "Attendance %", "Avg Marks", "Grade"],
      filteredStudentReports.map((s) => [s.id, s.name, s.email, s.course, s.year, s.status, s.attendance, s.averageMarks, s.grade])
    );

  const exportAttendance = () =>
    downloadCsv(
      "attendance_reports.csv",
      ["Course Code", "Course Name", "Date", "Total Students", "Present", "Absent", "Attendance %"],
      filteredAttendanceReports.map((r) => [r.courseCode, r.courseName, r.date, r.totalStudents, r.present, r.absent, r.percentage])
    );

  const exportExams = () =>
    downloadCsv(
      "exam_reports.csv",
      ["Exam", "Type", "Course Code", "Course Name", "Date", "Total Students", "Passed", "Failed", "Avg %", "Highest %", "Lowest %"],
      filteredExamReports.map((r) => [r.examName, r.examType, r.courseCode, r.courseName, r.date, r.totalStudents, r.passed, r.failed, r.averageMarks, r.highestMarks, r.lowestMarks])
    );

  const avgOrZero = (arr, fn) =>
    arr.length > 0 ? (arr.reduce((acc, x) => acc + fn(x), 0) / arr.length).toFixed(1) : "0.0";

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
      <div className="reports-tabs">
        {isAdmin && (
          <button
            className={`reports-tab ${activeTab === "students" ? "active" : ""}`}
            onClick={() => setActiveTab("students")}
          >
            Student Reports
          </button>
        )}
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
            {isAdmin && (
              <button className="reports-export-btn" onClick={exportStudents}>
                📥 Export CSV
              </button>
            )}
          </div>

          <div className="reports-toolbar">
            <label>Filter by Course:</label>
            <select
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
            >
              <option>All Courses</option>
              {studentCourseOptions.map((c) => (
                <option key={c}>{c}</option>
              ))}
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
                      <span className={`grade-badge ${gradeBadgeClass(student.grade)}`}>
                        {student.grade}
                      </span>
                    </td>
                  </tr>
                ))}
                {!loading && filteredStudentReports.length === 0 && (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      No student reports available.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      Loading reports...
                    </td>
                  </tr>
                )}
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
                <strong>{avgOrZero(filteredStudentReports, (s) => s.attendance)}%</strong>
                <span>Avg Attendance</span>
              </div>
            </div>
            <div className="reports-summary-card">
              <div className="summary-icon orange">▣</div>
              <div>
                <strong>{avgOrZero(filteredStudentReports, (s) => s.averageMarks)}</strong>
                <span>Avg Marks</span>
              </div>
            </div>
            <div className="reports-summary-card">
              <div className="summary-icon purple">A+</div>
              <div>
                <strong>
                  {filteredStudentReports.filter((s) => s.grade.startsWith("A")).length}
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
            {isAdmin && (
              <button className="reports-export-btn" onClick={exportAttendance}>
                📥 Export CSV
              </button>
            )}
          </div>

          <div className="reports-toolbar">
            <label>Filter by Course:</label>
            <select
              value={attendanceFilter}
              onChange={(e) => setAttendanceFilter(e.target.value)}
            >
              <option>All Courses</option>
              {courseCodeOptions.map((c) => (
                <option key={c}>{c}</option>
              ))}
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
                {!loading && filteredAttendanceReports.length === 0 && (
                  <tr>
                    <td colSpan="6" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      No attendance records yet.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan="6" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      Loading reports...
                    </td>
                  </tr>
                )}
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
                  {avgOrZero(filteredAttendanceReports, (r) => parseFloat(r.percentage))}%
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
            {isAdmin && (
              <button className="reports-export-btn" onClick={exportExams}>
                📥 Export CSV
              </button>
            )}
          </div>

          <div className="reports-toolbar">
            <label>Filter by Course:</label>
            <select
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value)}
            >
              <option>All Courses</option>
              {courseCodeOptions.map((c) => (
                <option key={c}>{c}</option>
              ))}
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
                        <small>{report.examType}</small>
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
                {!loading && filteredExamReports.length === 0 && (
                  <tr>
                    <td colSpan="9" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      No exam results yet.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan="9" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                      Loading reports...
                    </td>
                  </tr>
                )}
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
                  {filteredExamReports.length > 0 &&
                  filteredExamReports.reduce((acc, r) => acc + r.totalStudents, 0) > 0
                    ? ((filteredExamReports.reduce((acc, r) => acc + r.passed, 0) /
                        filteredExamReports.reduce((acc, r) => acc + r.totalStudents, 0)) * 100).toFixed(1)
                    : "0.0"}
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
