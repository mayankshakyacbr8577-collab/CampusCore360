import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { getStudentDashboard } from "../../services/dashboardService";
import { SparklesIcon } from "../../components/ai/icons";
import { useNavigate } from "react-router-dom";
import "../../App.css";
import "../../components/ai/ai.css";
import "./student.css";

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getStudentDashboard();
        setData(res.data);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load your dashboard.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <section className="erp-content">
        <div className="erp-panel" style={{ padding: "40px", textAlign: "center" }}>Loading dashboard...</div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="erp-content">
        <div className="erp-panel" style={{ padding: "40px", textAlign: "center", color: "#c0392b" }}>{error}</div>
      </section>
    );
  }

  const { student, attendance, results, upcomingExams } = data || {};

  return (
    <section className="erp-content">
      <div className="erp-page-header">
        <div>
          <span className="erp-welcome">STUDENT PORTAL</span>
          <h1>My Dashboard</h1>
          <p>
            Welcome back, {student?.name || user?.name}. Here is your academic overview.
          </p>
        </div>
      </div>

      {/* PROFILE STRIP */}
      <div className="erp-panel student-profile-strip">
        <div className="student-avatar-lg">{(student?.name || "S").charAt(0).toUpperCase()}</div>
        <div>
          <h2>{student?.name}</h2>
          <p>
            {student?.studentId} • {student?.course} • Year {student?.year}
            {student?.department ? ` • ${student.department}` : ""}
          </p>
        </div>
        <span className={`student-status ${student?.status === "Active" ? "active" : "inactive"}`}>
          {student?.status}
        </span>
      </div>

      {/* STAT CARDS */}
      <div className="erp-stats-grid">
        <div className="erp-stat-card">
          <div className="erp-stat-top"><div className="erp-stat-icon green">✓</div></div>
          <div className="erp-stat-number">{attendance?.percentage ?? "0"}%</div>
          <div className="erp-stat-label">My Attendance</div>
          <div className="erp-stat-footer"><span>{attendance?.present ?? 0} present / {attendance?.total ?? 0} total</span></div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-top"><div className="erp-stat-icon blue">▤</div></div>
          <div className="erp-stat-number">{results?.total ?? 0}</div>
          <div className="erp-stat-label">Total Results</div>
          <div className="erp-stat-footer"><span>{results?.passed ?? 0} passed / {results?.failed ?? 0} failed</span></div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-top"><div className="erp-stat-icon orange">◫</div></div>
          <div className="erp-stat-number">{results?.averagePercentage ?? "0"}%</div>
          <div className="erp-stat-label">Average Score</div>
          <div className="erp-stat-footer"><span>Across all courses</span></div>
        </div>

        <div className="erp-stat-card">
          <div className="erp-stat-top"><div className="erp-stat-icon purple">▣</div></div>
          <div className="erp-stat-number">{upcomingExams?.length ?? 0}</div>
          <div className="erp-stat-label">Upcoming Exams</div>
          <div className="erp-stat-footer"><span>For your courses</span></div>
        </div>
      </div>

      {/* CAMPUS AI PROMO */}
      <div className="ai-promo">
        <div className="ai-promo-icon">
          <SparklesIcon size={22} />
        </div>
        <div className="ai-promo-text">
          <strong>Campus AI Assistant</strong>
          <span>Ask about your attendance, results and upcoming exams.</span>
        </div>
        <button className="ai-promo-btn" onClick={() => navigate("/ai-assistant")}>
          Open Assistant →
        </button>
      </div>

      <div className="erp-bottom-grid">
        {/* RECENT RESULTS */}
        <div className="erp-panel">
          <div className="erp-panel-header">
            <div>
              <h2>Recent Results</h2>
              <p>Your latest exam outcomes</p>
            </div>
          </div>
          <div className="activity-list">
            {(results?.recent || []).length === 0 && (
              <div className="activity-item"><div><strong>No results yet</strong><span>Published results will appear here</span></div></div>
            )}
            {(results?.recent || []).map((r) => (
              <div className="activity-item" key={r._id}>
                <div className={`activity-avatar ${r.status === "Pass" ? "green" : "orange"}`}>✓</div>
                <div>
                  <strong>{r.course?.name || "Course"} — {r.examination?.name || "Exam"}</strong>
                  <span>
                    {r.grade} ({r.percentage}%) • {r.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* UPCOMING EXAMS */}
        <div className="erp-panel">
          <div className="erp-panel-header">
            <div>
              <h2>Upcoming Exams</h2>
              <p>Scheduled for your courses</p>
            </div>
          </div>
          <div className="activity-list">
            {(upcomingExams || []).length === 0 && (
              <div className="activity-item"><div><strong>No upcoming exams</strong><span>New schedules will appear here</span></div></div>
            )}
            {(upcomingExams || []).map((exam) => (
              <div className="activity-item" key={exam._id}>
                <div className="activity-avatar orange">✓</div>
                <div>
                  <strong>{exam.name}</strong>
                  <span>
                    {exam.course?.name} ({exam.course?.courseCode}) • {exam.examType} • {formatDate(exam.date)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default StudentDashboard;
