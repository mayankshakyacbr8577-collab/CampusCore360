const express = require("express");

const {
  registerUser,
  loginUser,
  getMe,
  logout,
} = require("../controllers/authController");

const { protect, optionalProtect } = require("../middleware/auth");

const router = express.Router();

// Register (public for students; admin token required for faculty/admin roles)
router.post("/register", optionalProtect, registerUser);

// Login
router.post("/login", loginUser);

// Current user
router.get("/me", protect, getMe);

// Logout
router.post("/logout", protect, logout);

module.exports = router;
