import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Check, Lock, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "../components/ui/ThemeToggle";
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

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!password.trim()) {
      setError("Please enter your password.");
      return;
    }

    setError("");
    setNotice("");
    setLoading(true);

    try {
      const user = await login(email.trim(), password);
      if (user?.mustChangePassword) {
        navigate("/change-password");
      } else {
        navigate("/dashboard");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Login failed. Please check your credentials."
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


      {/* RIGHT LOGIN SECTION */}

      <div className="login-section">

        <div className="login-card">

          <div className="mobile-brand">
            <span className="mobile-logo">CampusCore360</span>
          </div>


          <div className="login-heading">

            <span className="welcome-badge">
              Welcome back
            </span>

            <h2>Sign in to your account</h2>

            <p>
              Enter your credentials to access your campus dashboard.
            </p>

          </div>


          <form onSubmit={handleLogin}>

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


            {/* PASSWORD */}

            <div className="form-group">

              <label htmlFor="password">
                Password
              </label>

              <div className="input-wrapper">

                <input
                  id="password"
                  className="has-toggle"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>

              </div>

            </div>


            {/* NOTICE (e.g. after password reset) */}

            {notice && (
              <div className="login-notice">
                {notice}
              </div>
            )}


            {/* ERROR */}

            {error && (
              <div className="login-error">
                {error}
              </div>
            )}


            {/* OPTIONS */}

            <div className="login-options">

              <label className="remember">

                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />

                <span>Remember me</span>

              </label>

              <button
                type="button"
                className="forgot-password"
                onClick={() => navigate("/forgot-password")}
              >
                Forgot Password?
              </button>

            </div>


            {/* LOGIN BUTTON */}

            <button
              type="submit"
              className="login-btn"
              disabled={loading}
            >
              <span>{loading ? "Signing in..." : "Sign In"}</span>
              <ArrowRight size={17} strokeWidth={1.75} className="arrow" />
            </button>

          </form>


          <div className="security-note">

            <Lock size={12} strokeWidth={1.75} />

            <span>
              Your information is protected and secure.
            </span>

          </div>


          <div className="login-footer">
            CampusCore360 © 2026
          </div>

        </div>

      </div>

    </div>
  );
}

export default Login;
