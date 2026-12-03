const express = require('express');
const router = express.Router();
const {
  getStudentReports,
  getAttendanceReports,
  getExaminationReports
} = require('../controllers/reportsController');
const { protect, authorize } = require('../middleware/auth');

// Institution-wide student performance – admin only
router.route('/students')
  .get(protect, authorize('admin'), getStudentReports);

// Attendance & exam reports – admin full; faculty scoped to own courses in controller
router.route('/attendance')
  .get(protect, authorize('admin', 'faculty'), getAttendanceReports);

router.route('/examinations')
  .get(protect, authorize('admin', 'faculty'), getExaminationReports);

module.exports = router;
