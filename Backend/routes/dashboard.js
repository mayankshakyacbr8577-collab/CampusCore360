const express = require('express');
const router = express.Router();
const { getDashboardStats, getStudentDashboard } = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/auth');

// Institutional stats – admin & faculty only
router.route('/stats').get(protect, authorize('admin', 'faculty'), getDashboardStats);

// Personal dashboard – any authenticated user (students get own-data variant)
router.route('/student').get(protect, getStudentDashboard);

module.exports = router;
