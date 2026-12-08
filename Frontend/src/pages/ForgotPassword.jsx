import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Lock, ArrowRight, MailCheck } from "lucide-react";
import ThemeToggle from "../components/ui/ThemeToggle";
import { forgotPassword } from "../services/authService";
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      await forgotPassword(email.trim());
      setSubmitted(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Something went wrong. Please try again."
      );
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

            <h2>Forgot your password?</h2>

            <p>
              Enter your email address and we will send you a link to reset your password.
            </p>

          </div>


          {submitted ? (
            <div className="forgot-success">
              <MailCheck size={36} strokeWidth={1.5} className="forgot-success-icon" />
              <p className="forgot-success-message">
                If this email exists, a reset link has been sent.
              </p>
              <Link to="/login" className="forgot-back-link">
                Back to Sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>

              {/* EMAIL */}

              <div className="form-group">

                <label htmlFor="email">
                  Email Address
                </label>

                <div className="input-wrapper">

                  <input
                    id="email"
                    type="text"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                  />

                </div>

              </div>


              {/* ERROR */}

              {error && (
                <div className="login-error">
                  {error}
                </div>
              )}


              {/* SUBMIT BUTTON */}

              <button
                type="submit"
                className="login-btn"
                disabled={loading}
              >
                <span>{loading ? "Sending..." : "Send Reset Link"}</span>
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

export default ForgotPassword;
