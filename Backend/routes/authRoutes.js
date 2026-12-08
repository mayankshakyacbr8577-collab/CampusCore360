const express = require("express");

const {
  registerUser,
  loginUser,
  getMe,
  logout,
  changePassword,
  forgotPassword,
  resetPassword,
} = require("../controllers/authController");

const { protect, authorize } = require("../middleware/auth");
const {
  loginLimiter,
  registerLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
} = require("../middleware/authRateLimit");

const router = express.Router();

// Register — admin-only. Public/self registration is disabled so account
// provisioning stays under Admin control (Student/Faculty accounts are
// created via the provisioning service, not this endpoint).
router.post("/register", registerLimiter, protect, authorize("admin"), registerUser);

// Login — IP-keyed fixed-window throttle against credential guessing.
router.post("/login", loginLimiter, loginUser);

// Password reset — public, throttled (forgot sends email; reset consumes token).
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/reset-password", resetPasswordLimiter, resetPassword);

// Current user
router.get("/me", protect, getMe);

// Logout
router.post("/logout", protect, logout);

// Forced/first-login password change (allowlisted for mustChangePassword users)
router.put("/change-password", protect, changePassword);

module.exports = router;
