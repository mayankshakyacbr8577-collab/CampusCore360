import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation, Outlet, Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from "../../services/notificationService";
import CampusAIWidget from "../ai/CampusAIWidget";
import CamiIcon from "../mascot/CamiIcon";
import "../../App.css";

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

  const refreshUnread = async () => {
    try {
      const res = await getUnreadCount();
      setUnread(res.unread || 0);
    } catch { /* bell stays quiet on failure */ }
  };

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

  // Initial unread count + 60s poll; refresh on dropdown interactions too.
  useEffect(() => {
    refreshUnread();
    const t = setInterval(refreshUnread, 60000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  const menuItems = [
    { name: "Dashboard", icon: "▦" },
    { name: "Students", icon: "♙", roles: ["admin", "faculty"] },
    { name: "Faculty", icon: "♟", roles: ["admin", "faculty"] },
    { name: "Academics", icon: "▤", roles: ["admin", "faculty"] },
    { name: "Attendance", icon: "✓", roles: ["admin", "faculty"] },
    { name: "My Attendance", icon: "✓", path: "/my-attendance", roles: ["student"] },
    { name: "My Results", icon: "▤", path: "/my-results", roles: ["student"] },
    { name: "Courses", icon: "▣" },
    { name: "Examinations", icon: "▤", roles: ["admin", "faculty"] },
    { name: "Reports", icon: "◫", roles: ["admin", "faculty"] },
    { name: "User Accounts", icon: "♛", path: "/users", roles: ["admin"] },
    { name: "Audit Log", icon: "☰", path: "/audit-log", roles: ["admin"] },
    { name: "Knowledge Hub", icon: "◈", path: "/knowledge-hub" },
    { name: "Campus AI", icon: "✦", path: "/ai-assistant" },
  ].filter((item) => !item.roles || item.roles.includes(role));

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
          <div className="erp-brand-logo">C</div>
          <div className="erp-brand-text">
            <h2>CampusCore<span>360</span></h2>
            <p>Campus ERP</p>
          </div>
          <button
            className="sidebar-toggle"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? "›" : "‹"}
          </button>
        </div>

        <div className="erp-menu-title">
          MAIN MENU
        </div>

        <nav className="erp-nav">
          {menuItems.map((item) => (
            <button
              key={item.name}
              className={`erp-nav-item ${
                activeMenu === item.name ? "active" : ""
              }`}
              onClick={() => handleMenuClick(item)}
              data-tooltip={item.name}
            >
              <span className="erp-nav-icon">
                {item.path === "/ai-assistant" ? (
                  <CamiIcon size={17} />
                ) : (
                  item.icon
                )}
              </span>
              <span>{item.name}</span>
            </button>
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
            <span className="erp-nav-icon">⚙</span>
            <span>Settings</span>
          </button>

          <button
            className="erp-nav-item logout-item"
            onClick={handleLogout}
          >
            <span className="erp-nav-icon">↪</span>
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
          >
            ☰
          </button>

          <div className="erp-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Search students, faculty, courses..."
            />
          </div>

          <div className="erp-topbar-right">
            <div className="erp-notif" ref={notifRef}>
              <button
                className="erp-icon-btn"
                title="Notifications"
                onClick={openNotifications}
              >
                🔔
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
                    style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }}
                  />
                ) : (
                  user?.name ? user.name.charAt(0).toUpperCase() : "A"
                )}
              </div>
              <div className="erp-profile-info">
                <strong>{user?.name || "User"}</strong>
                <span>{user?.role || "User"}</span>
              </div>
              <span className="profile-arrow">⌄</span>
              {profileMenuOpen && (
                <div className="erp-profile-menu" onClick={(e) => e.stopPropagation()}>
                  <button onClick={() => { setProfileMenuOpen(false); navigate("/settings"); }}>
                    ⚙ Settings
                  </button>
                  <button className="menu-logout" onClick={handleLogout}>
                    ↪ Logout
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
