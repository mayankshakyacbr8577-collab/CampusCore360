const jwt = require("jsonwebtoken");
const User = require("../models/User");

const protect = async (req, res, next) => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. No token provided.",
      });
    }

    const token = authHeader.split(" ")[1];

    // Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Find user — never expose password hash or fencing token via req.user
    const user = await User.findById(decoded.id).select("-password -statusLockToken");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "User account is inactive.",
      });
    }

    // Token version check: JWTs carry `tv` (snapshot of tokenVersion at
    // issuance). Password changes/resets and isActive transitions bump
    // tokenVersion, so stale tokens are rejected. Legacy tokens without
    // `tv` fail this check once (undefined !== number) — intentional
    // one-time re-login at deploy.
    if (decoded.tv !== user.tokenVersion) {
      return res.status(401).json({
        success: false,
        code: "token_revoked",
        message: "Session has been revoked. Please log in again.",
      });
    }

    // Forced password change: flagged users may only reach the exact
    // allowlisted routes until they set a new password. Matching is on
    // "METHOD baseUrl+path" — no regex, no prefixes; lookalikes fail closed.
    if (user.mustChangePassword) {
      const ALLOWED = new Set([
        "GET /api/auth/me",
        "POST /api/auth/logout",
        "PUT /api/auth/change-password",
      ]);
      const routeKey = `${req.method} ${req.baseUrl}${req.path}`;
      if (!ALLOWED.has(routeKey)) {
        return res.status(403).json({
          success: false,
          code: "password_change_required",
          message: "You must change your password before continuing.",
        });
      }
    }

    // Attach user to request
    req.user = user;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token.",
    });
  }
};

// Attaches req.user when a valid token is present, but never rejects
const optionalProtect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select("-password");
      if (user && user.isActive) {
        req.user = user;
      }
    }
  } catch (error) {
    // Invalid/expired token – continue as anonymous
  }
  next();
};

// Role-based authorization
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Access denied. You are not authorized.",
      });
    }

    next();
  };
};

module.exports = {
  protect,
  authorize,
  optionalProtect,
};