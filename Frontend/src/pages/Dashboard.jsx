import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDashboardStats } from "../services/dashboardService";
import { SparklesIcon } from "../components/ai/icons";
import "../components/ai/ai.css";
import "../App.css";

const ACTIVITY_META = {
  student: { avatar: "blue", icon: "♙" },
  faculty: { avatar: "purple", icon: "♟" },
  course: { avatar: "orange", icon: "▣" },
  exam: { avatar: "green", icon: "✓" },
};

const timeAgo = (dateStr) => {
  const seconds = Math.floor((Date.now() - new Date(dateStr)) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? "s" : ""} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
};

const formatExamDate = (dateStr) =>
  new Date(dateStr).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getDashboardStats();
        setStats(res.data);
        setLastUpdated(new Date());
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load dashboard data.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleMenuClick = (name) => {
    const routes = {
      Students: "/students",
      Faculty: "/faculty",
      Courses: "/courses",
      Attendance: "/attendance",
    };
    navigate(routes[name]);
  };

  const counts = stats?.counts || {};
  const attendance = stats?.attendance?.today || { present: 0, absent: 0, total: 0, percentage: "0.0" };
  const absentPct = attendance.total > 0
    ? (100 - parseFloat(attendance.percentage)).toFixed(1)
    : "0.0";
  const activities = stats?.recentActivity || [];
  const upcomingExams = stats?.upcomingExams || [];

  if (loading) {
    return (
      <section className="erp-content">
        <div className="erp-panel" style={{ padding: "40px", textAlign: "center" }}>
          Loading dashboard...
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="erp-content">
        <div className="erp-panel" style={{ padding: "40px", textAlign: "center", color: "#c0392b" }}>
          {error}
        </div>
      </section>
    );
  }

  return (
    <section className="erp-content">

      {/* PAGE HEADER */}
      <div className="erp-page-header">

        <div>
          <span className="erp-welcome">
            OVERVIEW
          </span>

          <h1>Dashboard</h1>

          <p>
            Welcome back, {user?.name || "User"}. Here's what's happening on your campus.
          </p>
        </div>

        {isAdmin && (
          <button
            className="erp-primary-btn"
            onClick={() => navigate("/students")}
          >
            <span>＋</span>
            Add Student
          </button>
        )}

      </div>


      {/* STAT CARDS */}
      <div className="erp-stats-grid">

        <button
          className="erp-stat-card"
          onClick={() => handleMenuClick("Students")}
        >
          <div className="erp-stat-top">
            <div className="erp-stat-icon blue">
              ♙
            </div>
          </div>

          <div className="erp-stat-number">
            {(counts.students ?? 0).toLocaleString()}
          </div>

          <div className="erp-stat-label">
            Total Students
          </div>

          <div className="erp-stat-footer">
            <span>Active students</span>
            <span>→</span>
          </div>
        </button>


        <button
          className="erp-stat-card"
          onClick={() => handleMenuClick("Faculty")}
        >
          <div className="erp-stat-top">
            <div className="erp-stat-icon purple">
              ♟
            </div>
          </div>

          <div className="erp-stat-number">
            {(counts.faculty ?? 0).toLocaleString()}
          </div>

          <div className="erp-stat-label">
            Total Faculty
          </div>

          <div className="erp-stat-footer">
            <span>Active faculty</span>
            <span>→</span>
          </div>
        </button>


        <button
          className="erp-stat-card"
          onClick={() => handleMenuClick("Courses")}
        >
          <div className="erp-stat-top">
            <div className="erp-stat-icon orange">
              ▣
            </div>
          </div>

          <div className="erp-stat-number">
            {(counts.courses ?? 0).toLocaleString()}
          </div>

          <div className="erp-stat-label">
            Active Courses
          </div>

          <div className="erp-stat-footer">
            <span>{counts.departments ?? 0} departments</span>
            <span>→</span>
          </div>
        </button>


        <button
          className="erp-stat-card"
          onClick={() => handleMenuClick("Attendance")}
        >
          <div className="erp-stat-top">
            <div className="erp-stat-icon green">
              ✓
            </div>
          </div>

          <div className="erp-stat-number">
            {attendance.total > 0 ? `${attendance.percentage}%` : "—"}
          </div>

          <div className="erp-stat-label">
            Today's Attendance
          </div>

          <div className="erp-stat-footer">
            <span>Overall: {stats?.attendance?.overall?.percentage ?? "0.0"}%</span>
            <span>→</span>
          </div>
        </button>

      </div>


      {/* CAMPUS AI PROMO */}
      <div className="ai-promo">
        <div className="ai-promo-icon">
          <SparklesIcon size={22} />
        </div>
        <div className="ai-promo-text">
          <strong>Campus AI Assistant</strong>
          <span>Ask questions about attendance, results, exams and campus insights.</span>
        </div>
        <button className="ai-promo-btn" onClick={() => navigate("/ai-assistant")}>
          Open Assistant →
        </button>
      </div>


      {/* MAIN GRID */}
      <div className="erp-main-grid">


        {/* ATTENDANCE */}
        <div className="erp-panel attendance-panel">

          <div className="erp-panel-header">

            <div>
              <h2>Attendance Overview</h2>
              <p>Today's records</p>
            </div>

            <button
              className="erp-small-btn"
              onClick={() => handleMenuClick("Attendance")}
            >
              View Details
            </button>

          </div>


          <div className="attendance-content">

            <div className="attendance-circle">

              <div>
                <strong>{attendance.total > 0 ? `${attendance.percentage}%` : "—"}</strong>
                <span>Attendance</span>
              </div>

            </div>


            <div className="attendance-details">

              <div className="attendance-item">
                <span className="attendance-dot present"></span>
                <div>
                  <strong>Present</strong>
                  <span>{attendance.present.toLocaleString()} Records</span>
                </div>
                <b>{attendance.percentage}%</b>
              </div>

              <div className="attendance-item">
                <span className="attendance-dot absent"></span>
                <div>
                  <strong>Absent</strong>
                  <span>{attendance.absent.toLocaleString()} Records</span>
                </div>
                <b>{absentPct}%</b>
              </div>

              <div className="attendance-progress">
                <div
                  className="attendance-progress-fill"
                  style={{ width: `${Math.min(parseFloat(attendance.percentage) || 0, 100)}%` }}
                ></div>
              </div>

            </div>

          </div>

        </div>


        {/* QUICK ACTIONS */}
        <div className="erp-panel">

          <div className="erp-panel-header">

            <div>
              <h2>Quick Actions</h2>
              <p>Frequently used modules</p>
            </div>

          </div>

          <div className="quick-actions">

            {isAdmin && (
              <button
                onClick={() => navigate("/students")}
              >
                <span className="quick-icon blue">＋</span>
                <div>
                  <strong>Add Student</strong>
                  <small>Create student record</small>
                </div>
                <span>→</span>
              </button>
            )}

            <button
              onClick={() => navigate("/faculty")}
            >
              <span className="quick-icon purple">♟</span>
              <div>
                <strong>Manage Faculty</strong>
                <small>View faculty records</small>
              </div>
              <span>→</span>
            </button>

            <button
              onClick={() => navigate("/courses")}
            >
              <span className="quick-icon orange">▣</span>
              <div>
                <strong>Manage Courses</strong>
                <small>View active courses</small>
              </div>
              <span>→</span>
            </button>

            <button
              onClick={() => navigate("/reports")}
            >
              <span className="quick-icon green">◫</span>
              <div>
                <strong>Generate Report</strong>
                <small>Download campus report</small>
              </div>
              <span>→</span>
            </button>

          </div>

        </div>

      </div>


      {/* BOTTOM GRID */}
      <div className="erp-bottom-grid">


        {/* RECENT ACTIVITIES */}
        <div className="erp-panel">

          <div className="erp-panel-header">

            <div>
              <h2>Recent Activities</h2>
              <p>Latest campus updates</p>
            </div>

            <button
              className="erp-text-btn"
              onClick={() => navigate("/reports")}
            >
              View All
            </button>

          </div>


          <div className="activity-list">

            {activities.length === 0 && (
              <div className="activity-item">
                <div>
                  <strong>No recent activity</strong>
                  <span>New records will appear here</span>
                </div>
              </div>
            )}

            {activities.map((item, index) => {
              const meta = ACTIVITY_META[item.type] || ACTIVITY_META.course;
              return (
                <div className="activity-item" key={index}>

                  <div className={`activity-avatar ${meta.avatar}`}>
                    {meta.icon}
                  </div>

                  <div>
                    <strong>
                      {item.title}
                    </strong>

                    <span>
                      {item.subtitle} • {timeAgo(item.createdAt)}
                    </span>
                  </div>

                </div>
              );
            })}

          </div>

        </div>


        {/* RIGHT STACK: UPCOMING EXAMS + SYSTEM STATUS */}
        <div className="erp-panel-stack">

          <div className="erp-panel">

            <div className="erp-panel-header">

              <div>
                <h2>Upcoming Exams</h2>
                <p>Next scheduled examinations</p>
              </div>

              <button
                className="erp-small-btn"
                onClick={() => navigate("/examinations")}
              >
                View All
              </button>

            </div>

            <div className="activity-list">

              {upcomingExams.length === 0 && (
                <div className="activity-item">
                  <div>
                    <strong>No upcoming exams</strong>
                    <span>Scheduled exams will appear here</span>
                  </div>
                </div>
              )}

              {upcomingExams.map((exam, index) => (
                <div className="activity-item" key={index}>

                  <div className="activity-avatar orange">
                    ✓
                  </div>

                  <div>
                    <strong>
                      {exam.name}
                    </strong>

                    <span>
                      {exam.course?.name || "—"} ({exam.course?.courseCode || "—"}) • {exam.examType} • {formatExamDate(exam.date)}
                    </span>
                  </div>

                </div>
              ))}

            </div>

          </div>


          <div className="erp-panel system-panel">

            <div className="erp-panel-header">

              <div>
                <h2>System Status</h2>
                <p>CampusCore360 services</p>
              </div>

              <span className="system-online">
                ● Online
              </span>

            </div>


            <div className="system-status-list">

              <div>
                <span>Database</span>
                <b>Operational</b>
                <i></i>
              </div>

              <div>
                <span>Authentication</span>
                <b>Operational</b>
                <i></i>
              </div>

              <div>
                <span>Student Portal</span>
                <b>Operational</b>
                <i></i>
              </div>

              <div>
                <span>API Services</span>
                <b>Operational</b>
                <i></i>
              </div>

            </div>

            <div className="system-footer">
              Last updated {lastUpdated ? lastUpdated.toLocaleTimeString() : "—"}
            </div>

          </div>

        </div>

      </div>


      {/* FOOTER */}
      <footer className="erp-footer">
        <span>
          © 2026 CampusCore360
        </span>

        <span>
          Intelligent Campus ERP
        </span>
      </footer>

    </section>
  );
}

export default Dashboard;
