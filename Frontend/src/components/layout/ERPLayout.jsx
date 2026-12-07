import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useLocation, Outlet, Navigate } from "react-router-dom";
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  LibraryBig,
  FileText,
  ChartColumn,
  UserCog,
  ScrollText,
  Sparkles,
  Settings,
  LogOut,
  Search,
  Bell,
  ChevronDown,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from "../../services/notificationService";
import { getProfile, updatePreferences } from "../../services/settingsService";
import ThemeToggle from "../ui/ThemeToggle";
import { applyTheme } from "../../utils/theme";
import CampusAIWidget from "../ai/CampusAIWidget";
import "../../App.css";

const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [
      { name: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Academics",
    items: [
      { name: "Students", icon: GraduationCap, roles: ["admin", "faculty"] },
      { name: "Faculty", icon: Users, roles: ["admin", "faculty"] },
      { name: "Academics", icon: BookOpen, roles: ["admin", "faculty"] },
      { name: "Attendance", icon: ClipboardCheck, roles: ["admin", "faculty"] },
      { name: "My Attendance", icon: ClipboardCheck, path: "/my-attendance", roles: ["student"] },
      { name: "My Results", icon: ClipboardList, path: "/my-results", roles: ["student"] },
      { name: "Courses", icon: LibraryBig },
      { name: "Examinations", icon: FileText, roles: ["admin", "faculty"] },
    ],
  },
  {
    label: "Insights",
    items: [
      { name: "Reports", icon: ChartColumn, roles: ["admin", "faculty"] },
    ],
  },
  {
    label: "Campus",
    items: [
      { name: "User Accounts", icon: UserCog, path: "/users", roles: ["admin"] },
      { name: "Audit Log", icon: ScrollText, path: "/audit-log", roles: ["admin"] },
      { name: "Knowledge Hub", icon: BookOpen, path: "/knowledge-hub" },
      { name: "Campus AI", icon: Sparkles, path: "/ai-assistant" },
    ],
  },
];

function ERPLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef(null);

  // Notifications
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);
  const notifRef = useRef(null);

  // Apply the stored UI theme preference once per session mount.
  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((res) => {
        if (!cancelled) applyTheme(res?.data?.preferences?.theme);
      })
      .catch(() => { /* theme falls back to cached/system value */ });
    return () => { cancelled = true; };
  }, []);

  const refreshUnread = useCallback(async () => {
    try {
      const res = await getUnreadCount();
      setUnread(res.unread || 0);
    } catch { /* bell stays quiet on failure */ }
  }, []);

  const openNotifications = async () => {
    setNotifOpen((v) => !v);
    if (!notifOpen) {
      setNotifLoading(true);
      try {
        const res = await getNotifications();
        setNotifications(res.data || []);
      } catch { setNotifications([]); }
      finally { setNotifLoading(false); }
      refreshUnread();
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
      setUnread((u) => Math.max(0, u - 1));
    } catch { /* ignore */ }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnread(0);
    } catch { /* ignore */ }
  };

  // Pointer-tracking spotlight coordinates for .dash-hero/.kh-card etc.
  // Only on precise pointers; the CSS also gates on prefers-reduced-motion.
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const onMove = (e) => {
      const el = e.target?.closest?.(".dash-hero, .dash-snapshot, .ai-promo, .kh-card");
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => document.removeEventListener("pointermove", onMove);
  }, []);

  // Initial unread count + 60s poll; refresh on dropdown interactions too.
  useEffect(() => {
    const id = setTimeout(refreshUnread, 0);
    const t = setInterval(refreshUnread, 60000);
    return () => { clearTimeout(id); clearInterval(t); };
  }, [refreshUnread]);

  // Close notification dropdown on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Close profile dropdown on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const activeMenu =
    location.pathname === "/dashboard"
      ? "Dashboard"
      : location.pathname === "/ai-assistant"
        ? "Campus AI"
        : location.pathname
            .replace("/", "")
            .replace("-", " ")
            .replace(/\b\w/g, (char) => char.toUpperCase());

  const role = user?.role;

  // role = undefined shows the item to everyone; otherwise only listed roles
  const navSections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.roles || item.roles.includes(role)),
  })).filter((section) => section.items.length > 0);

  // Breadcrumb derived from the current route + role-filtered nav config.
  const itemPath = (item) =>
    item.path ||
    {
      Dashboard: "/dashboard",
      Students: "/students",
      Faculty: "/faculty",
      Academics: "/academics",
      Attendance: "/attendance",
      Courses: "/courses",
      Examinations: "/examinations",
      Reports: "/reports",
      "User Accounts": "/users",
      "Audit Log": "/audit-log",
    }[item.name];

  const breadcrumb = (() => {
    if (location.pathname === "/settings") {
      return { section: "Account", page: "Settings" };
    }
    for (const section of navSections) {
      const item = section.items.find((i) => itemPath(i) === location.pathname);
      if (item) {
        return {
          section: section.label === "Overview" ? null : section.label,
          page: item.name,
        };
      }
    }
    return null;
  })();

  const handleMenuClick = (item) => {
    setSidebarOpen(false);

    const routes = {
      Dashboard: "/dashboard",
      Students: "/students",
      Faculty: "/faculty",
      Academics: "/academics",
      Attendance: "/attendance",
      Courses: "/courses",
      Examinations: "/examinations",
      Reports: "/reports",
      "User Accounts": "/users",
      "Audit Log": "/audit-log",
    };

    navigate(item.path || routes[item.name]);
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const avatarInitial = user?.name ? user.name.charAt(0).toUpperCase() : "U";

  // Flagged accounts may only reach the forced password-change flow.
  // (Backend enforces the same restriction; this is the UX gate.)
  // Placed after all hooks to respect rules-of-hooks.
  if (user?.mustChangePassword) {
    return <Navigate to="/change-password" replace />;
  }

  return (
    <div className="erp-dashboard">

      {/* MOBILE OVERLAY */}
      {sidebarOpen && (
        <div
          className="erp-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`erp-sidebar ${
          sidebarOpen ? "sidebar-open" : ""
        } ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}
      >
        <div className="erp-brand">
          <button
            className="erp-brand-mark"
            onClick={() => { setSidebarOpen(false); navigate("/dashboard"); }}
            aria-label="CampusCore360 — go to dashboard"
          >
            Campus<span className="erp-brand-accent">Core</span>
            <span className="erp-brand-dot">360</span>
          </button>
          <button
            className="sidebar-toggle"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            data-tooltip={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={15} strokeWidth={1.75} /> : <PanelLeftClose size={15} strokeWidth={1.75} />}
          </button>
        </div>

        <nav className="erp-nav">
          {navSections.map((section) => (
            <div className="erp-nav-section" key={section.label}>
              <div className="erp-menu-title">{section.label}</div>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.name}
                    className={`erp-nav-item ${
                      activeMenu === item.name ? "active" : ""
                    }`}
                    onClick={() => handleMenuClick(item)}
                    data-tooltip={item.name}
                  >
                    <span className="erp-nav-icon">
                      <Icon size={17} strokeWidth={1.75} />
                    </span>
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="erp-sidebar-bottom">
          <button
            className={`erp-nav-item ${
              activeMenu === "Settings" ? "active" : ""
            }`}
            onClick={() => {
              setSidebarOpen(false);
              navigate("/settings");
            }}
            data-tooltip="Settings"
          >
            <span className="erp-nav-icon">
              <Settings size={17} strokeWidth={1.75} />
            </span>
            <span>Settings</span>
          </button>

          <button
            className="erp-nav-item logout-item"
            onClick={handleLogout}
            data-tooltip="Logout"
          >
            <span className="erp-nav-icon">
              <LogOut size={17} strokeWidth={1.75} />
            </span>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* MAIN AREA */}
      <main className="erp-main">
        {/* TOPBAR */}
        <header className="erp-topbar">
          <button
            className="erp-menu-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle navigation"
          >
            <Menu size={20} strokeWidth={1.75} />
          </button>

          {breadcrumb && (
            <nav className="erp-breadcrumb" aria-label="Breadcrumb">
              <span>Campus</span>
              {breadcrumb.section && <span className="erp-breadcrumb__sep">/</span>}
              {breadcrumb.section && <span>{breadcrumb.section}</span>}
              <span className="erp-breadcrumb__sep">/</span>
              <strong>{breadcrumb.page}</strong>
            </nav>
          )}

          <div className="erp-search">
            <Search size={15} strokeWidth={1.75} className="erp-search-icon" />
            <input
              type="text"
              placeholder="Search students, faculty, courses..."
              aria-label="Search"
            />
            <kbd className="erp-search-kbd">Ctrl K</kbd>
          </div>

          <div className="erp-topbar-right">
            <ThemeToggle
              onPersist={(theme) => {
                updatePreferences({ theme }).catch(() => { /* theme still applied locally */ });
              }}
            />
            <div className="erp-notif" ref={notifRef}>
              <button
                className="erp-icon-btn"
                title="Notifications"
                aria-label="Notifications"
                onClick={openNotifications}
              >
                <Bell size={18} strokeWidth={1.75} />
                {unread > 0 && <span className="notification-dot notification-count">{unread > 9 ? "9+" : unread}</span>}
              </button>
              {notifOpen && (
                <div className="notif-dropdown">
                  <div className="notif-header">
                    <strong>Notifications</strong>
                    {unread > 0 && (
                      <button className="notif-markall" onClick={handleMarkAllRead}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifLoading ? (
                    <div className="notif-empty">Loading…</div>
                  ) : notifications.length === 0 ? (
                    <div className="notif-empty">No notifications yet.</div>
                  ) : (
                    <ul className="notif-list">
                      {notifications.slice(0, 8).map((n) => (
                        <li
                          key={n._id}
                          className={n.read ? "notif-item read" : "notif-item"}
                          onClick={() => !n.read && handleMarkRead(n._id)}
                        >
                          <div className="notif-item-title">
                            {!n.read && <span className="notif-unread-dot" />}
                            {n.title}
                          </div>
                          <div className="notif-item-msg">{n.message}</div>
                          <div className="notif-item-time">
                            {new Date(n.createdAt).toLocaleString()}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="erp-profile" ref={profileRef} onClick={() => setProfileMenuOpen((v) => !v)}>
              <div className="erp-avatar">
                {user?.avatar ? (
                  <img
                    src={`http://localhost:5000${user.avatar}`}
                    alt={user?.name || "avatar"}
                  />
                ) : (
                  avatarInitial
                )}
              </div>
              <div className="erp-profile-info">
                <strong>{user?.name || "User"}</strong>
                <span>{user?.role || "User"}</span>
              </div>
              <ChevronDown size={15} strokeWidth={1.75} className="profile-arrow" />
              {profileMenuOpen && (
                <div className="erp-profile-menu" onClick={(e) => e.stopPropagation()}>
                  <button onClick={() => { setProfileMenuOpen(false); navigate("/settings"); }}>
                    <Settings size={14} strokeWidth={1.75} /> Settings
                  </button>
                  <button className="menu-logout" onClick={handleLogout}>
                    <LogOut size={14} strokeWidth={1.75} /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* CONTENT - Outlet renders child routes */}
        <section className="erp-content">
          <Outlet />
        </section>
      </main>

      {/* Floating Campus AI assistant */}
      <CampusAIWidget />
    </div>
  );
}

export default ERPLayout;
