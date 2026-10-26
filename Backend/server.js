const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

// Load env vars
dotenv.config();

// Connect to database
connectDB();

const app = express();

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Enable CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));

// Route files
const auth = require('./routes/auth');
const students = require('./routes/students');
const faculty = require('./routes/faculty');
const academics = require('./routes/academics');
const courses = require('./routes/courses');
const attendance = require('./routes/attendance');
const examinations = require('./routes/examinations');
const results = require('./routes/results');
const reports = require('./routes/reports');

// Mount routers
app.use('/api/auth', auth);
app.use('/api/students', students);
app.use('/api/faculty', faculty);
app.use('/api/academics', academics);
app.use('/api/courses', courses);
app.use('/api/attendance', attendance);
app.use('/api/examinations', examinations);
app.use('/api/results', results);
app.use('/api/reports', reports);

// Health check route
app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, message: 'Server is running' });
});

// Error handler middleware
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.log(`Error: ${err.message}`);
  // Close server & exit process
  server.close(() => process.exit(1));
});

module.exports = app;
