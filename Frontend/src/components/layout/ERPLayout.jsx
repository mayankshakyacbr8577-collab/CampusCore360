import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation, Outlet, Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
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
            <button
              className="erp-icon-btn"
              title="Notifications"
              onClick={() => alert("No new notifications.")}
            >
              🔔
              <span className="notification-dot"></span>
            </button>

            <div className="erp-profile" ref={profileRef} onClick={() => setProfileMenuOpen((v) => !v)}>
              <div className="erp-avatar">
                {user?.name ? user.name.charAt(0).toUpperCase() : "A"}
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
