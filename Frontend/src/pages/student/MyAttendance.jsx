import { useEffect, useState } from "react";
import { getMyAttendance } from "../../services/attendanceService";
import { attPctClass } from "../../utils/attendanceColors";
import "../../App.css";
import { ClipboardCheck, ClipboardList, Clock3 } from "lucide-react";
import "./student.css";

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

function MyAttendance() {
  const [summary, setSummary] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getMyAttendance();
        setSummary(res.summary || []);
        setRecords(res.data || []);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load your attendance.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const overallPct = summary.length
    ? (summary.reduce((s, c) => s + parseFloat(c.percentage || 0), 0) / summary.length).toFixed(1)
    : "0.0";

  return (
    <section className="erp-content">
      <div className="erp-page-header">
        <div>
          <span className="erp-welcome">STUDENT PORTAL</span>
          <h1>My Attendance</h1>
          <p>Your attendance records across all courses.</p>
        </div>
      </div>

      {loading ? (
        <div className="erp-panel" style={{ padding: "40px" }}>
          <span className="ui-skeleton ui-skeleton--title" />
          <span className="ui-skeleton ui-skeleton--card" />
        </div>
      ) : error ? (
        <div className="erp-panel inline-alert error">{error}</div>
      ) : (
        <>
          <div className="erp-stats-grid">
            <div className="erp-stat-card">
              <div className="erp-stat-top"><div className="erp-stat-icon green"><ClipboardCheck size={16} strokeWidth={1.75} /></div></div>
              <div className="erp-stat-number">{overallPct}%</div>
              <div className="erp-stat-label">Overall Attendance</div>
              <div className="erp-stat-footer"><span>Average across courses</span></div>
            </div>
            <div className="erp-stat-card">
              <div className="erp-stat-top"><div className="erp-stat-icon blue"><ClipboardList size={16} strokeWidth={1.75} /></div></div>
              <div className="erp-stat-number">{summary.length}</div>
              <div className="erp-stat-label">Courses</div>
              <div className="erp-stat-footer"><span>With attendance records</span></div>
            </div>
            <div className="erp-stat-card">
              <div className="erp-stat-top"><div className="erp-stat-icon orange"><Clock3 size={16} strokeWidth={1.75} /></div></div>
              <div className="erp-stat-number">{records.length}</div>
              <div className="erp-stat-label">Total Records</div>
              <div className="erp-stat-footer"><span>All marked sessions</span></div>
            </div>
          </div>

          {/* PER-COURSE SUMMARY */}
          <div className="erp-panel">
            <div className="erp-panel-header">
              <div><h2>Course-wise Summary</h2><p>Your attendance percentage per course</p></div>
            </div>
            <div className="student-table-wrapper">
              <table className="student-table">
                <thead>
                  <tr><th>Course</th><th>Code</th><th>Total</th><th>Present</th><th>Absent</th><th>Percentage</th></tr>
                </thead>
                <tbody>
                  {summary.length === 0 && (
                    <tr><td colSpan="6" className="student-empty">No attendance records yet</td></tr>
                  )}
                  {summary.map((s) => (
                    <tr key={s.course?._id}>
                      <td>{s.course?.name || "—"}</td>
                      <td>{s.course?.courseCode || "—"}</td>
                      <td>{s.total}</td>
                      <td>{s.present}</td>
                      <td>{s.absent}</td>
                      <td>
                        <span className={`att-badge ${attPctClass(s.percentage)}`}>
                          {s.percentage}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* RECENT RECORDS */}
          <div className="erp-panel">
            <div className="erp-panel-header">
              <div><h2>Recent Records</h2><p>Your latest attendance entries</p></div>
            </div>
            <div className="student-table-wrapper">
              <table className="student-table">
                <thead>
                  <tr><th>Date</th><th>Course</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {records.length === 0 && (
                    <tr><td colSpan="3" className="student-empty">No records yet</td></tr>
                  )}
                  {records.slice(0, 15).map((r) => (
                    <tr key={r._id}>
                      <td>{formatDate(r.date)}</td>
                      <td>{r.course?.name} ({r.course?.courseCode})</td>
                      <td>
                        <span className={`att-badge ${r.status === "Present" ? "good" : "bad"}`}>{r.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export default MyAttendance;
