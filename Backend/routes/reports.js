const express = require('express');
const router = express.Router();
const {
  getStudentReports,
  getAttendanceReports,
  getExaminationReports
} = require('../controllers/reportsController');
const { protect } = require('../middleware/auth');

router.route('/students')
  .get(protect, getStudentReports);

router.route('/attendance')
  .get(protect, getAttendanceReports);

router.route('/examinations')
  .get(protect, getExaminationReports);

module.exports = router;
