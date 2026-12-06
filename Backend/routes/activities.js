const express = require("express");
const Activity = require("../models/Activity");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

// GET /api/activities — admin-only audit log, newest first, paginated.
router.use(protect, authorize("admin"));

router.get("/", async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const [data, total] = await Promise.all([
      Activity.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("actorUserId", "name")
        .lean(),
      Activity.countDocuments(),
    ]);

    res.status(200).json({
      success: true,
      count: data.length,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      data,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch activity log" });
  }
});

module.exports = router;
