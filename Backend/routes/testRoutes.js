const express = require("express");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

// Any logged-in user can access
router.get("/profile", protect, (req, res) => {
  res.json({
    success: true,
    message: "Protected route working!",
    user: req.user,
  });
});

// Only admin can access
router.get("/admin", protect, authorize("admin"), (req, res) => {
  res.json({
    success: true,
    message: "Admin access granted!",
    user: req.user,
  });
});

module.exports = router;