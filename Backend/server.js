require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const studentRoutes = require("./routes/studentRoutes");

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const testRoutes = require("./routes/testRoutes");

// Import additional routes
const facultyRoutes = require("./routes/faculty");
const academicsRoutes = require("./routes/academics");
const coursesRoutes = require("./routes/courses");
const attendanceRoutes = require("./routes/attendance");
const examinationsRoutes = require("./routes/examinations");
const resultsRoutes = require("./routes/results");
const reportsRoutes = require("./routes/reports");
const dashboardRoutes = require("./routes/dashboard");
const settingsRoutes = require("./routes/settings");
const userRoutes = require("./routes/users");
const aiRoutes = require("./routes/ai");
const documentRoutes = require("./routes/documents");
const activityRoutes = require("./routes/activities");
const notificationRoutes = require("./routes/notifications");
const errorHandler = require("./middleware/errorHandler");
const { verifyTransporter } = require("./services/mailer");

const app = express();

// Render (and other PaaS hosts) terminate TLS at a proxy — trust the first
// hop so req.ip reflects the real client for rate limiting and logging.
app.set("trust proxy", 1);

// ===============================
// Middleware
// ===============================
// CORS origin allowlist: fixed production/dev origins plus optional env
// additions (FRONTEND_URL, CORS_ORIGINS — both comma-separated). Requests
// without an Origin header (curl, server-to-server) are allowed; browser
// cross-origin calls from unlisted origins are rejected.
const corsOriginList = [
  "https://campuscore360-1.onrender.com",
  "http://localhost:5173",
  "http://localhost:3000",
  ...(process.env.FRONTEND_URL || "").split(","),
  ...(process.env.CORS_ORIGINS || "").split(","),
]
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || corsOriginList.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(express.json());

// ===============================
// Test Route
// ===============================
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "CampusCore360 Backend is running successfully!",
  });
});

// ===============================
// Authentication Routes
// ===============================
app.use("/api/auth", authRoutes);

// ===============================
// Student Routes
// ===============================
app.use("/api/students", studentRoutes);

// ===============================
// Module Routes
// ===============================

// Faculty routes
app.use("/api/faculty", facultyRoutes);

// Academics routes
app.use("/api/academics", academicsRoutes);

// Courses routes
app.use("/api/courses", coursesRoutes);

// Attendance routes
app.use("/api/attendance", attendanceRoutes);

// Examinations routes
app.use("/api/examinations", examinationsRoutes);

// Results routes
app.use("/api/results", resultsRoutes);

// Reports routes
app.use("/api/reports", reportsRoutes);

// Dashboard routes
app.use("/api/dashboard", dashboardRoutes);

// Settings routes
app.use("/api/settings", settingsRoutes);

// Admin account-management routes (users, activation, password reset)
app.use("/api/users", userRoutes);

// Campus AI routes (stub until AI service is configured)
app.use("/api/ai", aiRoutes);

// AI Knowledge Hub document routes
app.use("/api/documents", documentRoutes);

// FR-10 audit log — admin-only
app.use("/api/activities", activityRoutes);

// In-app notifications — own data only
app.use("/api/notifications", notificationRoutes);

// Profile avatars — UUID filenames, unguessable but public-by-design
// (avatar photos are not sensitive; path traversal impossible via static).
app.use(
  "/uploads/avatars",
  express.static(
    path.join(
      process.env.UPLOAD_DIR
        ? path.resolve(process.env.UPLOAD_DIR)
        : path.join(__dirname, "uploads"),
      "avatars"
    )
  )
);

// ===============================
// Protected Test Routes
// ===============================
app.use("/api/test", testRoutes);

// ===============================
// Error Handler (must be last)
// ===============================
app.use(errorHandler);

// ===============================
// Server Port
// ===============================
const PORT = process.env.PORT || 5000;

// ===============================
// Start Server
// ===============================
const startServer = async () => {
  try {
    // Connect MongoDB
    await connectDB();

    // Start Express Server
    app.listen(PORT, () => {
      console.log(`CampusCore360 Backend running on port ${PORT}`);
    });

    // Check SMTP readiness once at startup (non-blocking; logs the result).
    verifyTransporter().catch(() => {});
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();