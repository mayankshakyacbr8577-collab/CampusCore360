import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Sparkles,
  MessagesSquare,
  BookOpen,
  TrendingUp,
  LayoutGrid,
  Lock,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "../components/ui/ThemeToggle";
import CampusMascot from "../components/mascot/CampusMascot";
import "../components/mascot/mascot.css";
import "../App.css";

const FEATURES = [
  {
    icon: MessagesSquare,
    title: "Campus AI Assistant",
    text: "Get intelligent answers to your campus-related queries.",
  },
  {
    icon: BookOpen,
    title: "AI Knowledge Hub",
    text: "Upload academic PDFs and ask questions using AI-powered document intelligence.",
  },
  {
    icon: TrendingUp,
    title: "Smart Academic Insights",
    text: "Access meaningful academic information and performance insights.",
  },
  {
    icon: LayoutGrid,
    title: "Intelligent ERP Management",
    text: "Manage students, faculty, academics, attendance and campus operations in one platform.",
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

          <span className="brand-eyebrow">
            <Sparkles size={11} strokeWidth={2.25} aria-hidden="true" />
            AI-Powered Campus Platform
          </span>

          <h1 className="brand-headline">
            AI-Powered Intelligent Campus ERP
          </h1>

          <p className="brand-tagline">
            One Campus. Smarter Decisions. Better Management.
          </p>

          <p className="brand-description">
            An intelligent campus ecosystem combining AI-powered
            assistance, document intelligence, academic insights and
            centralized ERP management.
          </p>

          <div className="feature-grid">

            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div className="feature-card" key={feature.title}>
                  <div className="feature-icon">
                    <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                  </div>
                  <div>
                    <strong>{feature.title}</strong>
                    <span>{feature.text}</span>
                  </div>
                </div>
              );
            })}

          </div>

          <div className="brand-visual">
            <div className="brand-mascot">
              <CampusMascot state="idle" size={104} showCaption={false} />
            </div>
            <div className="ai-chat-card">
              <p className="chat-bubble chat-question">
                What is the attendance policy?
              </p>
              <p className="chat-bubble chat-answer">
                According to the Student Handbook, 75% attendance is
                required for exam eligibility.
                <span className="chat-cite">Student Handbook · p.12</span>
              </p>
            </div>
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
            <span className="mobile-logo">
              CampusCore<span>360</span>
            </span>
            <div className="mobile-brand-text">
              <p className="mobile-headline">
                AI-Powered Intelligent Campus ERP
              </p>
              <p className="mobile-tagline">
                One Campus. Smarter Decisions. Better Management.
              </p>
            </div>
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
