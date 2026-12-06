const express = require("express");
const Notification = require("../models/Notification");
const { protect } = require("../middleware/auth");
const { cleanupUserNotifications } = require("../services/notifications");

const router = express.Router();
router.use(protect);

const READ_LIMIT = 10;

// Fire-and-forget retention cleanup: never blocks or fails the request.
const scheduleCleanup = (userId) => {
  cleanupUserNotifications(userId).catch((err) =>
    console.warn(
      JSON.stringify({
        level: "warn",
        scope: "notifications",
        msg: "retention cleanup failed",
        extra: err.message,
      })
    )
  );
};

// GET /api/notifications — all unread + latest 10 read, newest first.
// Cleanup runs after the response is sent; it only ever deletes READ docs.
router.get("/", async (req, res) => {
  try {
    const userId = req.user._id;
    const [unreadDocs, readDocs] = await Promise.all([
      Notification.find({ userId, read: false }).sort({ createdAt: -1 }).lean(),
      Notification.find({ userId, read: true })
        .sort({ createdAt: -1 })
        .limit(READ_LIMIT)
        .lean(),
    ]);
    const data = [...unreadDocs, ...readDocs].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
    res.status(200).json({ success: true, count: data.length, data });
    scheduleCleanup(userId);
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch notifications" });
  }
});

// GET /api/notifications/unread-count
router.get("/unread-count", async (req, res) => {
  try {
    const unread = await Notification.countDocuments({ userId: req.user._id, read: false });
    res.status(200).json({ success: true, unread });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch unread count" });
  }
});

// PATCH /api/notifications/:id/read — own notifications only.
router.patch("/:id/read", async (req, res) => {
  try {
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { read: true },
      { new: true }
    ).lean();
    if (!n) return res.status(404).json({ success: false, message: "Notification not found" });
    scheduleCleanup(req.user._id);
    res.status(200).json({ success: true, data: n });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to mark notification read" });
  }
});

// PATCH /api/notifications/read-all
router.patch("/read-all", async (req, res) => {
  try {
    await Notification.updateMany({ userId: req.user._id, read: false }, { read: true });
    scheduleCleanup(req.user._id);
    res.status(200).json({ success: true, message: "All notifications marked as read" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to mark notifications read" });
  }
});

module.exports = router;
