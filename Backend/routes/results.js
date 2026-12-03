const express = require('express');
const router = express.Router();
const {
  getResults,
  getMyResults,
  getStudentResults,
  createResult,
  updateResult,
  deleteResult
} = require('../controllers/resultController');
const { protect, authorize } = require('../middleware/auth');
const staffAccess = authorize('admin', 'faculty');

// All routes require login
router.use(protect);

// Own results (student self-service; must be before /:id)
router.get('/me', getMyResults);

// All results / create – admin & faculty only (students use /me or /student/:id)
router.route('/')
  .get(staffAccess, getResults)
  .post(staffAccess, createResult);

// Specific student – any authenticated role; controller enforces self-access for students
router.route('/student/:studentId')
  .get(getStudentResults);

// Update/delete – admin & faculty (faculty scoped to own courses in controller)
router.route('/:id')
  .put(staffAccess, updateResult)
  .delete(staffAccess, deleteResult);

module.exports = router;
