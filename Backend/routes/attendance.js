const express = require('express');
const router = express.Router();
const {
  getAttendance,
  getMyAttendance,
  getStudentAttendance,
  getCourseAttendance,
  markAttendance,
  updateAttendance,
  deleteAttendance
} = require('../controllers/attendanceController');
const { protect, authorize } = require('../middleware/auth');

// All routes require login
router.use(protect);

// Own attendance (student self-service; must be before /:id)
router.get('/me', getMyAttendance);

// All records / bulk mark – admin & faculty only
router.route('/')
  .get(authorize('admin', 'faculty'), getAttendance);

router.route('/mark')
  .post(authorize('admin', 'faculty'), markAttendance);

// Specific student – any authenticated role; controller enforces self-access for students
router.route('/student/:studentId')
  .get(getStudentAttendance);

// Specific course roster – admin & faculty only
router.route('/course/:courseId')
  .get(authorize('admin', 'faculty'), getCourseAttendance);

// Update/delete – admin & faculty (faculty scoped to own courses in controller)
router.route('/:id')
  .put(authorize('admin', 'faculty'), updateAttendance)
  .delete(authorize('admin', 'faculty'), deleteAttendance);

module.exports = router;
