import { useEffect, useState } from "react";
import { getMyResults } from "../../services/resultService";
import "../../App.css";
import { Award, ClipboardList, Percent } from "lucide-react";
import "./student.css";

function MyResults() {
  const [summary, setSummary] = useState(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getMyResults();
        setSummary(res.summary || null);
        setResults(res.data || []);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load your results.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <section className="erp-content">
      <div className="erp-page-header">
        <div>
          <span className="erp-welcome">STUDENT PORTAL</span>
          <h1>My Results</h1>
          <p>Your examination results and grades.</p>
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
          {summary && (
            <div className="erp-stats-grid">
              <div className="erp-stat-card">
                <div className="erp-stat-top"><div className="erp-stat-icon green"><Award size={16} strokeWidth={1.75} /></div></div>
                <div className="erp-stat-number">{summary.overallGrade || "—"}</div>
                <div className="erp-stat-label">Overall Grade</div>
                <div className="erp-stat-footer"><span>{summary.overallPercentage}% aggregate</span></div>
              </div>
              <div className="erp-stat-card">
                <div className="erp-stat-top"><div className="erp-stat-icon blue"><ClipboardList size={16} strokeWidth={1.75} /></div></div>
                <div className="erp-stat-number">{summary.totalResults}</div>
                <div className="erp-stat-label">Total Exams</div>
                <div className="erp-stat-footer"><span>{summary.passed} passed / {summary.failed} failed</span></div>
              </div>
              <div className="erp-stat-card">
                <div className="erp-stat-top"><div className="erp-stat-icon orange"><Percent size={16} strokeWidth={1.75} /></div></div>
                <div className="erp-stat-number">{summary.overallPercentage}%</div>
                <div className="erp-stat-label">Overall Percentage</div>
                <div className="erp-stat-footer"><span>Marks aggregated</span></div>
              </div>
            </div>
          )}

          <div className="erp-panel">
            <div className="erp-panel-header">
              <div><h2>Result Cards</h2><p>Course-wise examination outcomes</p></div>
            </div>
            <div className="student-table-wrapper">
              <table className="student-table">
                <thead>
                  <tr><th>Course</th><th>Examination</th><th>Type</th><th>Marks</th><th>Grade</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {results.length === 0 && (
                    <tr><td colSpan="6" className="student-empty">No results published yet</td></tr>
                  )}
                  {results.map((r) => (
                    <tr key={r._id}>
                      <td>{r.course?.name} ({r.course?.courseCode})</td>
                      <td>{r.examination?.name || "—"}</td>
                      <td>{r.examination?.examType || "—"}</td>
                      <td>{r.marksObtained}/{r.totalMarks} ({r.percentage}%)</td>
                      <td><strong>{r.grade}</strong></td>
                      <td>
                        <span className={`att-badge ${r.status === "Pass" ? "good" : "bad"}`}>{r.status}</span>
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

export default MyResults;
