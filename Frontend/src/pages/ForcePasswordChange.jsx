import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { changePassword as apiChangePassword } from "../services/authService";
import "../App.css";

// Mandatory screen for accounts flagged mustChangePassword (e.g. new
// accounts provisioned by an admin with a temporary password). The
// backend restricts flagged users to this flow until completion.
function ForcePasswordChange() {
  const navigate = useNavigate();
  const { user, setSession, logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Please fill in all fields.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must differ from the temporary password.");
      return;
    }

    setLoading(true);
    try {
      const data = await apiChangePassword(currentPassword, newPassword);
      setSession(data); // stores fresh JWT + cleared flag
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || "Password change failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    // Use context logout so React auth state is cleared — calling the
    // service directly would leave `user` set and /login would bounce
    // the user back into the app.
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="login-page">
      <div className="login-section">
        <div className="login-card">
          <div className="login-heading">
            <span className="welcome-badge">Security required</span>
            <h2>Set a new password</h2>
            <p>
              Your account was created with a temporary password.
              Choose a new password to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="currentPassword">Temporary password</label>
              <div className="input-wrapper">
                <input
                  id="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter temporary password"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="newPassword">New password</label>
              <div className="input-wrapper">
                <input
                  id="newPassword"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm new password</label>
              <div className="input-wrapper">
                <input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                />
              </div>
            </div>

            {error && <div className="login-error">{error}</div>}

            <button type="submit" className="login-btn" disabled={loading}>
              <span>{loading ? "Updating..." : "Update password"}</span>
            </button>
          </form>

          <div className="login-footer" style={{ marginTop: "16px" }}>
            <button
              type="button"
              className="forgot-password"
              onClick={handleLogout}
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ForcePasswordChange;
