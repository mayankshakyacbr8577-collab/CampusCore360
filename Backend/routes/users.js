const express = require("express");
const { getUsers, setActive, resetPassword } = require("../controllers/userController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

// All account-management endpoints are admin-only.
router.use(protect, authorize("admin"));

router.get("/", getUsers);
router.patch("/:id/active", setActive);
router.post("/:id/reset-password", resetPassword);

module.exports = router;
