import { useState } from "react";
import "./settings.css";

function Settings() {
  const [activeTab, setActiveTab] = useState("profile");

  // Profile Settings State
  const [profile, setProfile] = useState({
    name: "Admin User",
    email: "admin@campuscore360.com",
    phone: "+91 98765 43210",
    role: "Administrator",
    department: "IT Department",
    avatar: "A",
  });

  // System Settings State
  const [systemSettings, setSystemSettings] = useState({
    institutionName: "CampusCore360",
    institutionCode: "CC360",
    address: "123 Education Street, Campus City",
    contactEmail: "info@campuscore360.com",
    contactPhone: "+91 98765 43210",
    academicYear: "2024-2025",
    timezone: "Asia/Kolkata",
    language: "English",
  });

  // Preferences State
  const [preferences, setPreferences] = useState({
    theme: "light",
    notifications: true,
    emailAlerts: true,
    twoFactorAuth: false,
    sessionTimeout: "30",
    dateFormat: "DD/MM/YYYY",
    timeFormat: "24-hour",
  });

  // Password Change State
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const handleProfileSave = () => {
    alert("Profile updated successfully!");
  };

  const handleSystemSave = () => {
    alert("System settings saved successfully!");
  };

  const handlePreferencesSave = () => {
    alert("Preferences saved successfully!");
  };

  const handlePasswordChange = () => {
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      alert("Please fill all password fields.");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      alert("New password and confirm password do not match.");
      return;
    }
    alert("Password changed successfully!");
    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
  };

  return (
    <div className="settings-page">

      {/* HEADER */}
      <div className="settings-header">
        <div>
          <span className="settings-badge">SETTINGS</span>
          <h1>Settings</h1>
          <p>
            Manage your profile, system settings and preferences.
          </p>
        </div>
      </div>

      {/* TABS */}
      <div className="settings-tabs">
        <button
          className={`settings-tab ${activeTab === "profile" ? "active" : ""}`}
          onClick={() => setActiveTab("profile")}
        >
          Profile
        </button>
        <button
          className={`settings-tab ${activeTab === "system" ? "active" : ""}`}
          onClick={() => setActiveTab("system")}
        >
          System
        </button>
        <button
          className={`settings-tab ${activeTab === "preferences" ? "active" : ""}`}
          onClick={() => setActiveTab("preferences")}
        >
          Preferences
        </button>
        <button
          className={`settings-tab ${activeTab === "security" ? "active" : ""}`}
          onClick={() => setActiveTab("security")}
        >
          Security
        </button>
      </div>

      {/* ================= PROFILE TAB ================= */}
      {activeTab === "profile" && (
        <div className="settings-content">
          <div className="settings-card">
            <h2>Profile Settings</h2>
            <p className="settings-card-description">
              Update your personal information and contact details.
            </p>

            <div className="settings-avatar-section">
              <div className="settings-avatar-large">
                {profile.avatar}
              </div>
              <button className="avatar-change-btn">
                Change Avatar
              </button>
            </div>

            <div className="settings-form-grid">
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Phone Number</label>
                <input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Role</label>
                <input
                  type="text"
                  value={profile.role}
                  disabled
                />
              </div>

              <div className="form-group">
                <label>Department</label>
                <input
                  type="text"
                  value={profile.department}
                  onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                />
              </div>
            </div>

            <div className="settings-form-actions">
              <button onClick={handleProfileSave}>Save Changes</button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SYSTEM TAB ================= */}
      {activeTab === "system" && (
        <div className="settings-content">
          <div className="settings-card">
            <h2>System Settings</h2>
            <p className="settings-card-description">
              Configure institutional settings and system preferences.
            </p>

            <div className="settings-form-grid">
              <div className="form-group">
                <label>Institution Name</label>
                <input
                  type="text"
                  value={systemSettings.institutionName}
                  onChange={(e) => setSystemSettings({ ...systemSettings, institutionName: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Institution Code</label>
                <input
                  type="text"
                  value={systemSettings.institutionCode}
                  onChange={(e) => setSystemSettings({ ...systemSettings, institutionCode: e.target.value })}
                />
              </div>

              <div className="form-group full-width">
                <label>Address</label>
                <input
                  type="text"
                  value={systemSettings.address}
                  onChange={(e) => setSystemSettings({ ...systemSettings, address: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Contact Email</label>
                <input
                  type="email"
                  value={systemSettings.contactEmail}
                  onChange={(e) => setSystemSettings({ ...systemSettings, contactEmail: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Contact Phone</label>
                <input
                  type="tel"
                  value={systemSettings.contactPhone}
                  onChange={(e) => setSystemSettings({ ...systemSettings, contactPhone: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Academic Year</label>
                <input
                  type="text"
                  value={systemSettings.academicYear}
                  onChange={(e) => setSystemSettings({ ...systemSettings, academicYear: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Timezone</label>
                <select
                  value={systemSettings.timezone}
                  onChange={(e) => setSystemSettings({ ...systemSettings, timezone: e.target.value })}
                >
                  <option>Asia/Kolkata</option>
                  <option>Asia/Dubai</option>
                  <option>America/New_York</option>
                  <option>Europe/London</option>
                </select>
              </div>

              <div className="form-group">
                <label>Language</label>
                <select
                  value={systemSettings.language}
                  onChange={(e) => setSystemSettings({ ...systemSettings, language: e.target.value })}
                >
                  <option>English</option>
                  <option>Hindi</option>
                  <option>Spanish</option>
                  <option>French</option>
                </select>
              </div>
            </div>

            <div className="settings-form-actions">
              <button onClick={handleSystemSave}>Save Settings</button>
            </div>
          </div>
        </div>
      )}

      {/* ================= PREFERENCES TAB ================= */}
      {activeTab === "preferences" && (
        <div className="settings-content">
          <div className="settings-card">
            <h2>User Preferences</h2>
            <p className="settings-card-description">
              Customize your experience with personal preferences.
            </p>

            <div className="settings-form-grid">
              <div className="form-group">
                <label>Theme</label>
                <select
                  value={preferences.theme}
                  onChange={(e) => setPreferences({ ...preferences, theme: e.target.value })}
                >
                  <option>Light</option>
                  <option>Dark</option>
                  <option>System Default</option>
                </select>
              </div>

              <div className="form-group">
                <label>Date Format</label>
                <select
                  value={preferences.dateFormat}
                  onChange={(e) => setPreferences({ ...preferences, dateFormat: e.target.value })}
                >
                  <option>DD/MM/YYYY</option>
                  <option>MM/DD/YYYY</option>
                  <option>YYYY-MM-DD</option>
                </select>
              </div>

              <div className="form-group">
                <label>Time Format</label>
                <select
                  value={preferences.timeFormat}
                  onChange={(e) => setPreferences({ ...preferences, timeFormat: e.target.value })}
                >
                  <option>24-hour</option>
                  <option>12-hour</option>
                </select>
              </div>

              <div className="form-group">
                <label>Session Timeout (minutes)</label>
                <input
                  type="number"
                  value={preferences.sessionTimeout}
                  onChange={(e) => setPreferences({ ...preferences, sessionTimeout: e.target.value })}
                />
              </div>
            </div>

            <div className="settings-toggles">
              <div className="toggle-item">
                <div>
                  <strong>Enable Notifications</strong>
                  <small>Receive browser notifications</small>
                </div>
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={preferences.notifications}
                    onChange={(e) => setPreferences({ ...preferences, notifications: e.target.checked })}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>

              <div className="toggle-item">
                <div>
                  <strong>Email Alerts</strong>
                  <small>Receive email notifications</small>
                </div>
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={preferences.emailAlerts}
                    onChange={(e) => setPreferences({ ...preferences, emailAlerts: e.target.checked })}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>

              <div className="toggle-item">
                <div>
                  <strong>Two-Factor Authentication</strong>
                  <small>Add extra security to your account</small>
                </div>
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={preferences.twoFactorAuth}
                    onChange={(e) => setPreferences({ ...preferences, twoFactorAuth: e.target.checked })}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>
            </div>

            <div className="settings-form-actions">
              <button onClick={handlePreferencesSave}>Save Preferences</button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SECURITY TAB ================= */}
      {activeTab === "security" && (
        <div className="settings-content">
          <div className="settings-card">
            <h2>Security Settings</h2>
            <p className="settings-card-description">
              Change your password and manage security options.
            </p>

            <div className="password-section">
              <h3>Change Password</h3>

              <div className="settings-form-grid">
                <div className="form-group full-width">
                  <label>Current Password</label>
                  <input
                    type="password"
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                    placeholder="Enter current password"
                  />
                </div>

                <div className="form-group">
                  <label>New Password</label>
                  <input
                    type="password"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    placeholder="Enter new password"
                  />
                </div>

                <div className="form-group">
                  <label>Confirm New Password</label>
                  <input
                    type="password"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                    placeholder="Confirm new password"
                  />
                </div>
              </div>

              <div className="settings-form-actions">
                <button onClick={handlePasswordChange}>Change Password</button>
              </div>
            </div>

            <div className="security-info">
              <h3>Security Tips</h3>
              <ul>
                <li>Use a strong password with at least 8 characters</li>
                <li>Include uppercase, lowercase, numbers and special characters</li>
                <li>Don't share your password with anyone</li>
                <li>Change your password regularly</li>
                <li>Enable two-factor authentication for extra security</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Settings;
