import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Sparkles,
  MessagesSquare,
  BookOpen,
  TrendingUp,
  LayoutGrid,
  Quote,
  UserCheck,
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
    text: "Instant campus answers.",
  },
  {
    icon: BookOpen,
    title: "AI Knowledge Hub",
    text: "Chat with your PDFs.",
  },
  {
    icon: TrendingUp,
    title: "Smart Academic Insights",
    text: "Performance at a glance.",
  },
  {
    icon: LayoutGrid,
    title: "Intelligent ERP",
    text: "Students, faculty, attendance.",
  },
];

const TRUST_ITEMS = [
  { icon: Quote, label: "Source-cited answers" },
  { icon: UserCheck, label: "Role-based access" },
  { icon: Lock, label: "Private by design" },
];

const DEMO_QUESTION = "What is the attendance policy?";
const DEMO_ANSWER =
  "According to the Student Handbook, 75% attendance is required for exam eligibility.";
const DEMO_SOURCE = "Student Handbook · p.12";

const DEMO_MASCOT_STATE = {
  typing: "listening",
  thinking: "thinking",
  answering: "speaking",
  done: "happy",
};

function DemoChatCard() {
  const [staticMode] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [phase, setPhase] = useState("typing");
  const [qLen, setQLen] = useState(0);
  const [aLen, setALen] = useState(0);

  useEffect(() => {
    if (staticMode) return undefined;
    let alive = true;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    const run = async () => {
      while (alive) {
        setPhase("typing");
        for (let i = 1; i <= DEMO_QUESTION.length; i += 1) {
          if (!alive) return;
          setQLen(i);
           
          await wait(42);
        }
         
        await wait(400);
        if (!alive) return;
        setPhase("thinking");
         
        await wait(1100);
        if (!alive) return;
        setPhase("answering");
        for (let i = 1; i <= DEMO_ANSWER.length; i += 1) {
          if (!alive) return;
          setALen(i);
           
          await wait(13);
        }
        if (!alive) return;
        setPhase("done");
         
        await wait(3000);
        if (!alive) return;
        setQLen(0);
        setALen(0);
      }
    };

    run();
    return () => {
      alive = false;
    };
  }, [staticMode]);

  const showAnswer =
    staticMode || phase === "answering" || phase === "done";
  const showChip = staticMode || phase === "done";

  return (
    <>
      <p className="visually-hidden">
        Live demo: a user asks "{DEMO_QUESTION}" and Campus AI answers with a
        source-cited response from the Student Handbook.
      </p>
      <div className="demo-card" aria-hidden="true">
        <div className="demo-head">
          <span className="demo-live-dot" aria-hidden="true" />
          <span className="demo-label">Cami · Live demo</span>
        </div>

        <div className="demo-body">
          <p className="demo-q">
            {staticMode ? DEMO_QUESTION : DEMO_QUESTION.slice(0, qLen)}
            {!staticMode && phase === "typing" && (
              <span className="demo-caret" aria-hidden="true" />
            )}
          </p>

          {!staticMode && phase === "thinking" && (
            <p className="demo-thinking" aria-hidden="true">
              <i />
              <i />
              <i />
            </p>
          )}

          {showAnswer && (
            <p className="demo-a">
              {staticMode ? DEMO_ANSWER : DEMO_ANSWER.slice(0, aLen)}
            </p>
          )}

          {showChip && <span className="demo-chip">{DEMO_SOURCE}</span>}
        </div>

        <div className="demo-mascot">
          <CampusMascot
            state={staticMode ? "happy" : DEMO_MASCOT_STATE[phase]}
            size={72}
            showCaption={false}
          />
        </div>
      </div>
    </>
  );
}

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

        <div className="brand-glow" aria-hidden="true" />

        <div className="brand-top">
          <div className="brand-logo-large" aria-label="CampusCore360">
            CampusCore<span>360</span>
          </div>

          <span className="brand-eyebrow">
            <Sparkles size={11} strokeWidth={2.25} aria-hidden="true" />
            AI-Powered Campus Platform
          </span>
        </div>

        <div className="brand-mid">
          <div className="brand-head">
            <h1 className="brand-headline">
              <span className="headline-ai">AI-Powered</span>{" "}
              Intelligent <span className="headline-erp">Campus ERP</span>
            </h1>

            <p className="brand-tagline">
              One Campus. Smarter Decisions. Better Management.
            </p>
          </div>

          <DemoChatCard />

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
        </div>

        <div className="brand-bottom">
          <div className="trust-strip">
            {TRUST_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <span className="trust-item" key={item.label}>
                  <Icon size={13} strokeWidth={1.9} aria-hidden="true" />
                  {item.label}
                </span>
              );
            })}
          </div>

          <div className="brand-footer">
            © 2026 CampusCore360
          </div>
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
