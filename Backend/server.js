const express = require("express");
const cors = require("cors");
const studentRoutes = require("./routes/studentRoutes");
require("dotenv").config();

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const testRoutes = require("./routes/testRoutes");

const app = express();

// ===============================
// Middleware
// ===============================
app.use(cors());
app.use(express.json());
app.use("/api/students", studentRoutes);

// ===============================
// Authentication Routes
// ===============================
app.use("/api/auth", authRoutes);

// ===============================
// Protected Test Routes
// ===============================
app.use("/api/test", testRoutes);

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
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();