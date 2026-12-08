import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, Lock, ArrowRight } from "lucide-react";
import ThemeToggle from "../components/ui/ThemeToggle";
import { resetPassword } from "../services/authService";
import "../App.css";

const FEATURES = [
  {
    title: "Smart Campus Management",
    text: "Manage your campus from one platform.",
  },
  {
    title: "Secure & Reliable",
    text: "Designed for modern educational institutions.",
  },
  {
    title: "Centralized Information",
    text: "Access important campus data easily.",
  },
];

const PASSWORD_RULES = [
  { label: "At least 8 characters", test: (p) => p.length >= 8 },
  { label: "One uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { label: "One lowercase letter", test: (p) => /[a-z]/.test(p) },
  { label: "One number", test: (p) => /\d/.test(p) },
  { label: "One special character", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const isPasswordValid = (p) => PASSWORD_RULES.every((r) => r.test(p));

function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const next = {};
    if (!newPassword) {
      next.newPassword = "Please enter a new password.";
    } else if (!isPasswordValid(newPassword)) {
      next.newPassword =
        "Password must be at least 8 characters and include uppercase, lowercase, a number and a special character.";
    }
    if (!confirmPassword) {
      next.confirmPassword = "Please confirm your new password.";
    } else if (confirmPassword !== newPassword) {
      next.confirmPassword = "Passwords do not match.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!token) {
      setError("Invalid or expired reset link.");
      return;
    }
    if (!validate()) {
      return;
    }

    setError("");
    setLoading(true);

    try {
      await resetPassword(token, newPassword);
      navigate("/login", {
        state: { notice: "Password reset successful. Please sign in." },
        replace: true,
      });
    } catch (err) {
      const message =
        err.response?.data?.message ||
        "Something went wrong. Please try again.";
      if (err.response?.status === 400 || /invalid|expired/i.test(message)) {
        setError("Invalid or expired reset link.");
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">

      <ThemeToggle className="login-theme-toggle" />

      {/* LEFT BRANDING SECTION */}

      <div className="login-brand-section">

        <div className="brand-content">

          <div className="brand-logo-large" aria-label="CampusCore360">
            CampusCore<span>360</span>
          </div>

          <p className="brand-tagline">
            One campus. Every record. Clear.
          </p>

          <p className="brand-description">
            A centralized platform to manage students, faculty,
            academics and campus operations efficiently.
          </p>

          <div className="feature-list">

            {FEATURES.map((feature) => (
              <div className="feature-item" key={feature.title}>
                <div className="feature-icon">
                  <Check size={13} strokeWidth={2} />
                </div>
                <div>
                  <strong>{feature.title}</strong>
                  <span>{feature.text}</span>
                </div>
              </div>
            ))}

          </div>

        </div>

        <div className="brand-footer">
          © 2026 CampusCore360
        </div>

      </div>


      {/* RIGHT FORM SECTION */}

      <div className="login-section">

        <div className="login-card">

          <div className="mobile-brand">
            <span className="mobile-logo">CampusCore360</span>
          </div>


          <div className="login-heading">

            <span className="welcome-badge">
              Account recovery
            </span>

            <h2>Reset your password</h2>

            <p>
              Choose a new password for your account.
            </p>

          </div>


          {!token ? (
            <div className="forgot-success">
              <p className="login-error">
                Invalid or expired reset link.
              </p>
              <Link to="/forgot-password" className="forgot-back-link">
                Request a new reset link
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>

              {/* NEW PASSWORD */}

              <div className="form-group">

                <label htmlFor="newPassword">
                  New Password
                </label>

                <div className="input-wrapper">

                  <input
                    id="newPassword"
                    className="has-toggle"
                    type={showNewPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (errors.newPassword) {
                        setErrors((prev) => ({ ...prev, newPassword: "" }));
                      }
                    }}
                    placeholder="Enter new password"
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    aria-label="Toggle password visibility"
                  >
                    {showNewPassword ? "Hide" : "Show"}
                  </button>

                </div>

                {errors.newPassword && (
                  <p className="form-error">{errors.newPassword}</p>
                )}

              </div>


              {/* CONFIRM PASSWORD */}

              <div className="form-group">

                <label htmlFor="confirmPassword">
                  Confirm Password
                </label>

                <div className="input-wrapper">

                  <input
                    id="confirmPassword"
                    className="has-toggle"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errors.confirmPassword) {
                        setErrors((prev) => ({ ...prev, confirmPassword: "" }));
                      }
                    }}
                    placeholder="Confirm new password"
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label="Toggle password visibility"
                  >
                    {showConfirmPassword ? "Hide" : "Show"}
                  </button>

                </div>

                {errors.confirmPassword && (
                  <p className="form-error">{errors.confirmPassword}</p>
                )}

              </div>


              {/* ERROR */}

              {error && (
                <div className="login-error">
                  {error}
                  {error === "Invalid or expired reset link." && (
                    <>
                      {" "}
                      <Link to="/forgot-password" className="forgot-back-link">
                        Request a new reset link
                      </Link>
                    </>
                  )}
                </div>
              )}


              {/* SUBMIT BUTTON */}

              <button
                type="submit"
                className="login-btn"
                disabled={loading}
              >
                <span>{loading ? "Resetting..." : "Reset Password"}</span>
                <ArrowRight size={17} strokeWidth={1.75} className="arrow" />
              </button>

            </form>
          )}


          <div className="security-note">

            <Lock size={12} strokeWidth={1.75} />

            <span>
              Your information is protected and secure.
            </span>

          </div>


          <div className="login-footer">
            <Link to="/login" className="forgot-back-link">
              Back to Sign in
            </Link>
          </div>

        </div>

      </div>

    </div>
  );
}

export default ResetPassword;
