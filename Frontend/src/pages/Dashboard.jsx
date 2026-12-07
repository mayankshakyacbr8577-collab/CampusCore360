import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
} from "recharts";
import { Sparkles,
  GraduationCap,
  Users,
  LibraryBig,
  ClipboardCheck,
  FileText,
  ArrowRight,
  ArrowUpRight,
  UserPlus,
  ChartColumn,
  CalendarClock,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getDashboardStats } from "../services/dashboardService";
import "../components/ai/ai.css";
import "../App.css";
import "./dashboard.css";

const ACTIVITY_META = {
  student: { avatar: "blue", icon: GraduationCap },
  faculty: { avatar: "purple", icon: Users },
  course: { avatar: "orange", icon: LibraryBig },
  exam: { avatar: "green", icon: FileText },
};

const QUICK_ACTIONS = [
  { name: "Students", label: "Add Student", sub: "Create student record", icon: UserPlus, tone: "blue", adminOnly: true },
  { name: "Faculty", label: "Manage Faculty", sub: "View faculty records", icon: Users, tone: "purple" },
  { name: "Courses", label: "Manage Courses", sub: "View active courses", icon: LibraryBig, tone: "orange" },
  { name: "Reports", label: "Generate Report", sub: "Download campus report", icon: ChartColumn, tone: "green" },
];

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

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

const fadeUp = {
  hidden: { opacity: 0, y: 8 },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, delay: i * 0.04, ease: [0.22, 0.61, 0.36, 1] },
  }),
};

function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const reduceMotion = useReducedMotion();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [chartColors, setChartColors] = useState({ accent: "", track: "" });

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

  // Chart colors come from CSS variables so they follow light/dark theme.
  useEffect(() => {
    const read = () => {
      const cs = getComputedStyle(document.documentElement);
      setChartColors({
        accent: cs.getPropertyValue("--accent").trim(),
        track: cs.getPropertyValue("--surface-2").trim(),
      });
    };
    read();
    window.addEventListener("cc360:theme", read);
    return () => window.removeEventListener("cc360:theme", read);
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
  const activities = stats?.recentActivity || [];
  const upcomingExams = stats?.upcomingExams || [];

  const firstName = (user?.name || "there").split(" ")[0];
  const todayPct = parseFloat(attendance.percentage) || 0;
  const overallPct = parseFloat(stats?.attendance?.overall?.percentage) || 0;
  const hasToday = attendance.total > 0;
  const heroPct = hasToday ? todayPct : overallPct;

  if (loading) {
    return (
      <section className="erp-content">
        <div className="erp-panel dash-loading">
          <span className="ui-skeleton ui-skeleton--title" />
          <span className="ui-skeleton ui-skeleton--card" />
          <span className="ui-skeleton ui-skeleton--card" />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="erp-content">
        <div className="erp-panel dash-error">
          {error}
        </div>
      </section>
    );
  }

  const MotionSection = reduceMotion ? "div" : motion.section;
  const motionProps = reduceMotion
    ? {}
    : { variants: fadeUp, initial: "hidden", animate: "show" };

  return (
    <section className="erp-content">

      {/* GREETING HEADER */}
      <MotionSection className="dash-header" {...motionProps} custom={0}>
        <div>
          <h1 className="dash-greeting">{greeting()}, {firstName}</h1>
          <p className="dash-subtitle">
            {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            {" — "}here's what's happening on your campus.
          </p>
        </div>
        {isAdmin && (
          <button
            className="erp-primary-btn"
            onClick={() => navigate("/students")}
          >
            <UserPlus size={15} strokeWidth={1.75} />
            Add Student
          </button>
        )}
      </MotionSection>

      {/* BENTO GRID */}
      <div className="dash-bento">

        {/* HERO — today's attendance */}
        <MotionSection
          className="dash-hero erp-panel"
          {...(reduceMotion ? {} : { variants: fadeUp, initial: "hidden", animate: "show", custom: 1 })}
        >
          <div className="dash-hero__main">
            <div className="dash-hero__label">
              <ClipboardCheck size={16} strokeWidth={1.75} />
              {hasToday ? "Attendance today" : "Attendance"}
            </div>
            <div className="dash-hero__number">
              {heroPct.toFixed(1)}%
            </div>
            {hasToday ? (
              <div className="dash-hero__meta">
                <span><b className="dash-dot dash-dot--present" />{attendance.present.toLocaleString()} present</span>
                <span><b className="dash-dot dash-dot--absent" />{attendance.absent.toLocaleString()} absent</span>
                <span className="dash-hero__total">{attendance.total.toLocaleString()} records</span>
              </div>
            ) : (
              <div className="dash-hero__meta">
                <span className="dash-hero__total">No attendance marked today</span>
              </div>
            )}
            <div className="attendance-progress dash-hero__progress">
              <div
                className="attendance-progress-fill"
                style={{ width: `${Math.min(heroPct, 100)}%` }}
              />
            </div>
          </div>

          <div className="dash-hero__chart">
            <div className="dash-hero__chart-title">Attendance rate</div>
            <div className="dash-hero__chart-sub">
              {hasToday
                ? `Today ${todayPct.toFixed(1)}% · ${overallPct.toFixed(1)}% overall`
                : `No attendance marked today · ${overallPct.toFixed(1)}% overall`}
            </div>
            <div className="dash-gauge">
              <ResponsiveContainer width="100%" height={168}>
                <RadialBarChart
                  innerRadius="70%"
                  outerRadius="92%"
                  data={[{ value: Math.min(heroPct, 100) }]}
                  startAngle={90}
                  endAngle={-270}
                >
                  <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                  <RadialBar
                    dataKey="value"
                    cornerRadius={8}
                    fill={chartColors.accent}
                    background={{ fill: chartColors.track }}
                  />
                </RadialBarChart>
              </ResponsiveContainer>
              <div className="dash-gauge__center">
                <strong>{heroPct.toFixed(1)}%</strong>
                <span>{hasToday ? "today" : "overall"}</span>
              </div>
            </div>
            <button
              className="erp-small-btn dash-hero__cta"
              onClick={() => handleMenuClick("Attendance")}
            >
              View details
            </button>
          </div>
        </MotionSection>

        {/* SIDE — campus snapshot */}
        <MotionSection
          className="dash-snapshot erp-panel"
          {...(reduceMotion ? {} : { variants: fadeUp, initial: "hidden", animate: "show", custom: 2 })}
        >
          <div className="erp-panel-header">
            <div>
              <h2>Campus snapshot</h2>
              <p>People &amp; programs</p>
            </div>
          </div>
          <div className="dash-snapshot__rows">
            <button className="dash-snapshot__row" onClick={() => handleMenuClick("Students")}>
              <span className="dash-snapshot__icon"><GraduationCap size={16} strokeWidth={1.75} /></span>
              <span className="dash-snapshot__label">Students</span>
              <span className="dash-snapshot__value">{(counts.students ?? 0).toLocaleString()}</span>
              <ArrowUpRight size={14} strokeWidth={1.75} className="dash-snapshot__arrow" />
            </button>
            <button className="dash-snapshot__row" onClick={() => handleMenuClick("Faculty")}>
              <span className="dash-snapshot__icon"><Users size={16} strokeWidth={1.75} /></span>
              <span className="dash-snapshot__label">Faculty</span>
              <span className="dash-snapshot__value">{(counts.faculty ?? 0).toLocaleString()}</span>
              <ArrowUpRight size={14} strokeWidth={1.75} className="dash-snapshot__arrow" />
            </button>
            <button className="dash-snapshot__row" onClick={() => handleMenuClick("Courses")}>
              <span className="dash-snapshot__icon"><LibraryBig size={16} strokeWidth={1.75} /></span>
              <span className="dash-snapshot__label">Courses</span>
              <span className="dash-snapshot__value">{(counts.courses ?? 0).toLocaleString()}</span>
              <ArrowUpRight size={14} strokeWidth={1.75} className="dash-snapshot__arrow" />
            </button>
            <div className="dash-snapshot__row dash-snapshot__row--static">
              <span className="dash-snapshot__icon"><FileText size={16} strokeWidth={1.75} /></span>
              <span className="dash-snapshot__label">Departments</span>
              <span className="dash-snapshot__value">{counts.departments ?? 0}</span>
            </div>
          </div>
        </MotionSection>
      </div>

      {/* AI PROMO — flat banner */}
      <MotionSection
        className="ai-promo"
        {...(reduceMotion ? {} : { variants: fadeUp, initial: "hidden", animate: "show", custom: 3 })}
      >
        <div className="ai-promo-icon">
          <Sparkles size={20} strokeWidth={1.75} />
        </div>
        <div className="ai-promo-text">
          <strong>Campus AI Assistant</strong>
          <span>Ask questions about attendance, results, exams and campus insights.</span>
        </div>
        <button className="ai-promo-btn" onClick={() => navigate("/ai-assistant")}>
          Open Assistant <ArrowRight size={14} strokeWidth={1.75} />
        </button>
      </MotionSection>

      {/* LOWER GRID */}
      <div className="erp-main-grid">

        {/* RECENT ACTIVITIES */}
        <MotionSection
          className="erp-panel"
          {...(reduceMotion ? {} : { variants: fadeUp, initial: "hidden", animate: "show", custom: 4 })}
        >
          <div className="erp-panel-header">
            <div>
              <h2>Recent activity</h2>
              <p>Latest campus updates</p>
            </div>
            <button className="erp-text-btn" onClick={() => navigate("/reports")}>
              View all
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
              const Icon = meta.icon;
              return (
                <div className="activity-item" key={index}>
                  <div className={`activity-avatar ${meta.avatar}`}>
                    <Icon size={14} strokeWidth={1.75} />
                  </div>
                  <div>
                    <strong>{item.title}</strong>
                    <span>{item.subtitle} • {timeAgo(item.createdAt)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </MotionSection>

        {/* QUICK ACTIONS */}
        <MotionSection
          className="erp-panel"
          {...(reduceMotion ? {} : { variants: fadeUp, initial: "hidden", animate: "show", custom: 5 })}
        >
          <div className="erp-panel-header">
            <div>
              <h2>Quick actions</h2>
              <p>Frequently used modules</p>
            </div>
          </div>

          <div className="quick-actions">
            {QUICK_ACTIONS.filter((a) => !a.adminOnly || isAdmin).map((action) => {
              const Icon = action.icon;
              const routes = {
                Students: "/students",
                Faculty: "/faculty",
                Courses: "/courses",
                Attendance: "/attendance",
                Reports: "/reports",
              };
              return (
                <button key={action.name} onClick={() => navigate(routes[action.name])}>
                  <span className={`quick-icon ${action.tone}`}>
                    <Icon size={15} strokeWidth={1.75} />
                  </span>
                  <div>
                    <strong>{action.label}</strong>
                    <small>{action.sub}</small>
                  </div>
                  <ArrowRight size={14} strokeWidth={1.75} />
                </button>
              );
            })}
          </div>
        </MotionSection>
      </div>

      {/* BOTTOM GRID */}
      <div className="erp-bottom-grid">

        {/* UPCOMING EXAMS */}
        <MotionSection
          className="erp-panel"
          {...(reduceMotion ? {} : { variants: fadeUp, initial: "hidden", animate: "show", custom: 6 })}
        >
          <div className="erp-panel-header">
            <div>
              <h2>Upcoming exams</h2>
              <p>Next scheduled examinations</p>
            </div>
            <button className="erp-small-btn" onClick={() => navigate("/examinations")}>
              View all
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
                  <CalendarClock size={14} strokeWidth={1.75} />
                </div>
                <div>
                  <strong>{exam.name}</strong>
                  <span>
                    {exam.course?.name || "—"} ({exam.course?.courseCode || "—"}) • {exam.examType} • {formatExamDate(exam.date)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </MotionSection>

        {/* SYSTEM STATUS */}
        <MotionSection
          className="erp-panel system-panel"
          {...(reduceMotion ? {} : { variants: fadeUp, initial: "hidden", animate: "show", custom: 7 })}
        >
          <div className="erp-panel-header">
            <div>
              <h2>System status</h2>
              <p>CampusCore360 services</p>
            </div>
            <span className="system-online">Online</span>
          </div>

          <div className="system-status-list">
            <div><span>Database</span><b>Operational</b><i /></div>
            <div><span>Authentication</span><b>Operational</b><i /></div>
            <div><span>Student Portal</span><b>Operational</b><i /></div>
            <div><span>API Services</span><b>Operational</b><i /></div>
          </div>

          <div className="system-footer">
            Last updated {lastUpdated ? lastUpdated.toLocaleTimeString() : "—"}
          </div>
        </MotionSection>

      </div>

      {/* FOOTER */}
      <footer className="erp-footer">
        <span>© 2026 CampusCore360</span>
        <span>Intelligent Campus ERP</span>
      </footer>

    </section>
  );
}

export default Dashboard;
