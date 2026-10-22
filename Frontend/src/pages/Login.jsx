import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../App.css";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("admin@gmail.com");
  const [password, setPassword] = useState("admin");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = (e) => {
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

    // Temporary navigation.
    // Later this will be replaced with Backend API authentication.
    navigate("/dashboard");
  };

  return (
    <div className="login-page">

      {/* LEFT BRANDING SECTION */}

      <div className="login-brand-section">

        <div className="brand-content">

          <div className="brand-logo-large">
            C
          </div>

          <h1>CampusCore<span>360</span></h1>

          <p className="brand-tagline">
            Intelligent Campus ERP
          </p>

          <p className="brand-description">
            A centralized platform to manage students, faculty,
            academics and campus operations efficiently.
          </p>

          <div className="feature-list">

            <div className="feature-item">
              <div className="feature-icon">✓</div>
              <div>
                <strong>Smart Campus Management</strong>
                <span>Manage your campus from one platform.</span>
              </div>
            </div>

            <div className="feature-item">
              <div className="feature-icon">✓</div>
              <div>
                <strong>Secure & Reliable</strong>
                <span>Designed for modern educational institutions.</span>
              </div>
            </div>

            <div className="feature-item">
              <div className="feature-icon">✓</div>
              <div>
                <strong>Centralized Information</strong>
                <span>Access important campus data easily.</span>
              </div>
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
            <div className="mobile-logo">C</div>
            <div>
              <h2>CampusCore<span>360</span></h2>
              <p>Intelligent Campus ERP</p>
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

                <span className="input-icon">
                  @
                </span>

                <input
                  id="email"
                  type="email"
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

                <span className="input-icon">
                  •
                </span>

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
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
                onClick={() => alert("Forgot Password feature coming soon.")}
              >
                Forgot Password?
              </button>

            </div>


            {/* LOGIN BUTTON */}

            <button
              type="submit"
              className="login-btn"
            >
              <span>Sign In</span>
              <span className="arrow">→</span>
            </button>

          </form>


          <div className="security-note">

            <span>🔒</span>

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
