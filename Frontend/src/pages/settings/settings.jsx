import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { apiUrl } from "../../config/api";
import {
  getProfile,
  updateProfile,
  updatePreferences,
  changePassword,
  getSystemSettings,
  updateSystemSettings,
  uploadAvatar,
  deleteAvatar,
} from "../../services/settingsService";
import { Sun, Moon, Monitor, Upload, Trash2 } from "lucide-react";
import { applyTheme } from "../../utils/theme";
import "./settings.css";

const ROLE_LABELS = {
  admin: "Administrator",
  faculty: "Faculty",
  student: "Student",
};

const DEFAULT_PREFERENCES = {
  theme: "light",
  notifications: true,
  emailAlerts: true,
  twoFactorAuth: false,
  sessionTimeout: "30",
  dateFormat: "DD/MM/YYYY",
  timeFormat: "24-hour",
};

function Settings() {
  const { user, updateUser, setSession } = useAuth();
  const isAdmin = user?.role === "admin";
  const [activeTab, setActiveTab] = useState("profile");

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [systemSettings, setSystemSettings] = useState(null);
  const [systemLoaded, setSystemLoaded] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const avatarInputRef = useRef(null);

  // Profile Settings State
  const [profileForm, setProfileForm] = useState({
    name: "",
    email: "",
    phone: "",
    department: "",
    avatar: "",
  });

  // Preferences State
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);

  // Password Change State
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: "", text: "" }), 4000);
  };

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await getProfile();
        const data = res.data;
        setProfile(data);
        setProfileForm({
          name: data.name || "",
          email: data.email || "",
          phone: data.phone || "",
          department: data.department || "",
          avatar: data.avatar || "",
        });
        setPreferences({ ...DEFAULT_PREFERENCES, ...(data.preferences || {}) });
      } catch (err) {
        showMessage("error", err.response?.data?.message || "Failed to load profile.");
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, []);

  // Load system settings lazily when the System tab is opened
  useEffect(() => {
    if (activeTab === "system" && !systemLoaded) {
      const loadSystem = async () => {
        try {
          const res = await getSystemSettings();
          setSystemSettings(res.data);
        } catch (err) {
          showMessage("error", err.response?.data?.message || "Failed to load system settings.");
        } finally {
          setSystemLoaded(true);
        }
      };
      loadSystem();
    }
  }, [activeTab, systemLoaded]);

  const handleProfileSave = async () => {
    setSaving(true);
    try {
      const res = await updateProfile(profileForm);
      const updated = res.data;
      setProfile(updated);
      updateUser({
        ...user,
        name: updated.name,
        email: updated.email,
        role: updated.role,
      });
      showMessage("success", "Profile updated successfully!");
    } catch (err) {
      showMessage("error", err.response?.data?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleSystemSave = async () => {
    setSaving(true);
    try {
      const res = await updateSystemSettings(systemSettings);
      setSystemSettings(res.data);
      showMessage("success", "System settings saved successfully!");
    } catch (err) {
      showMessage("error", err.response?.data?.message || "Failed to save system settings.");
    } finally {
      setSaving(false);
    }
  };

  const handlePreferencesSave = async () => {
    setSaving(true);
    try {
      await updatePreferences({
        ...preferences,
        sessionTimeout: String(preferences.sessionTimeout),
      });
      showMessage("success", "Preferences saved successfully!");
    } catch (err) {
      showMessage("error", err.response?.data?.message || "Failed to save preferences.");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async () => {
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      showMessage("error", "Please fill all password fields.");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showMessage("error", "New password and confirm password do not match.");
      return;
    }

    setSaving(true);
    try {
      const res = await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      // Backend bumped tokenVersion — store the fresh JWT it returned.
      if (res?.token && res?.user) setSession(res);
      showMessage("success", "Password changed successfully!");
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      showMessage("error", err.response?.data?.message || "Failed to change password.");
    } finally {
      setSaving(false);
    }
  };

  const avatarLetter = profileForm.avatar
    ? null
    : profileForm.name
      ? profileForm.name.charAt(0).toUpperCase()
      : "?";

  const handleAvatarFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showMessage("error", "Avatar must be 2 MB or smaller.");
      return;
    }
    setAvatarBusy(true);
    try {
      const res = await uploadAvatar(file);
      setProfileForm((f) => ({ ...f, avatar: res.avatar || "" }));
      setProfile((p) => ({ ...p, avatar: res.avatar || "" }));
      updateUser?.({ ...user, avatar: res.avatar || "" });
      showMessage("success", "Avatar updated.");
    } catch (err) {
      const status = err.response?.status;
      const msg =
        status === 401
          ? "Session expired — please log in again."
          : status === 413
            ? "File exceeds the 2 MB limit."
            : status === 400
              ? err.response?.data?.message || "Unsupported image format."
              : status
                ? "Upload failed due to a server error."
                : "Cannot reach the server — check your connection.";
      showMessage("error", msg);
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleAvatarRemove = async () => {
    setAvatarBusy(true);
    try {
      await deleteAvatar();
      setProfileForm((f) => ({ ...f, avatar: "" }));
      setProfile((p) => ({ ...p, avatar: "" }));
      updateUser?.({ ...user, avatar: "" });
      showMessage("success", "Avatar removed.");
    } catch (err) {
      showMessage("error", err.response?.data?.message || "Failed to remove avatar.");
    } finally {
      setAvatarBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="settings-page">
        <div className="settings-card settings-loading">
          <span className="ui-skeleton ui-skeleton--title" />
          <span className="ui-skeleton ui-skeleton--text" />
          <span className="ui-skeleton ui-skeleton--text" />
        </div>
      </div>
    );
  }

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

      {message.text && (
        <div className={`settings-message ${message.type}`}>{message.text}</div>
      )}

      {/* TABS */}
      <div className="settings-tabs">
        <button
          className={`settings-tab ${activeTab === "profile" ? "active" : ""}`}
          onClick={() => setActiveTab("profile")}
        >
          Profile
        </button>
        {isAdmin && (
          <button
            className={`settings-tab ${activeTab === "system" ? "active" : ""}`}
            onClick={() => setActiveTab("system")}
          >
            System
          </button>
        )}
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
                {profileForm.avatar ? (
                  <img
                    src={apiUrl(profileForm.avatar)}
                    alt="Avatar"
                    className="settings-avatar-img"
                  />
                ) : (
                  avatarLetter
                )}
              </div>
              <div className="settings-avatar-actions">
                <button
                  className="avatar-change-btn"
                  disabled={avatarBusy}
                  onClick={() => avatarInputRef.current?.click()}
                >
                  <><Upload size={13} strokeWidth={1.75} /> {avatarBusy ? "Uploading…" : profileForm.avatar ? "Change Avatar" : "Upload Avatar"}</>
                </button>
                {profileForm.avatar && (
                  <button
                    className="avatar-change-btn"
                    disabled={avatarBusy}
                    onClick={handleAvatarRemove}
                  >
                    <Trash2 size={13} strokeWidth={1.75} /> Remove
                  </button>
                )}
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: "none" }}
                onChange={handleAvatarFile}
              />
              <p className="settings-avatar-hint">
                JPEG, PNG or WebP — max 2 MB.
              </p>
            </div>

            <div className="settings-form-grid">
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Phone Number</label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Role</label>
                <input
                  type="text"
                  value={ROLE_LABELS[profile?.role] || profile?.role || ""}
                  disabled
                />
              </div>

              <div className="form-group">
                <label>Department</label>
                <input
                  type="text"
                  value={profileForm.department}
                  onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                />
              </div>
            </div>

            <div className="settings-form-actions">
              <button onClick={handleProfileSave} disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </button>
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

            {systemSettings ? (
              <>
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
                  <button onClick={handleSystemSave} disabled={saving}>
                    {saving ? "Saving..." : "Save Settings"}
                  </button>
                </div>
              </>
            ) : (
              <p className="settings-card-description">Loading system settings...</p>
            )}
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
                <div className="theme-segmented" role="group" aria-label="Theme">
                  {[
                    { value: "light", label: "Light", icon: Sun },
                    { value: "dark", label: "Dark", icon: Moon },
                    { value: "system", label: "System", icon: Monitor },
                  ].map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      type="button"
                      className={preferences.theme === value ? "active" : ""}
                      onClick={() => {
                        setPreferences({ ...preferences, theme: value });
                        applyTheme(value);
                      }}
                    >
                      <Icon size={14} strokeWidth={1.75} />
                      {label}
                    </button>
                  ))}
                </div>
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
              <button onClick={handlePreferencesSave} disabled={saving}>
                {saving ? "Saving..." : "Save Preferences"}
              </button>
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
                <button onClick={handlePasswordChange} disabled={saving}>
                  {saving ? "Changing..." : "Change Password"}
                </button>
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
