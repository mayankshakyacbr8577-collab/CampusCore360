const express = require('express');
const router = express.Router();
const {
  getAttendance,
  getStudentAttendance,
  getCourseAttendance,
  markAttendance,
  updateAttendance,
  deleteAttendance
} = require('../controllers/attendanceController');
const { protect } = require('../middleware/auth');

router.route('/')
  .get(protect, getAttendance);

router.route('/mark')
  .post(protect, markAttendance);

router.route('/student/:studentId')
  .get(protect, getStudentAttendance);

router.route('/course/:courseId')
  .get(protect, getCourseAttendance);

router.route('/:id')
  .put(protect, updateAttendance)
  .delete(protect, deleteAttendance);

module.exports = router;
