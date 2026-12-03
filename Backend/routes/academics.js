const express = require('express');
const router = express.Router();
const {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getPrograms,
  createProgram,
  updateProgram,
  deleteProgram,
  getSemesters,
  createSemester,
  updateSemester,
  deleteSemester,
  getSessions,
  createSession,
  updateSession,
  deleteSession
} = require('../controllers/academicsController');
const { protect, authorize } = require('../middleware/auth');
const adminOnly = authorize('admin');

// Departments
router.route('/departments')
  .get(protect, getDepartments)
  .post(protect, adminOnly, createDepartment);

router.route('/departments/:id')
  .put(protect, adminOnly, updateDepartment)
  .delete(protect, adminOnly, deleteDepartment);

// Programs
router.route('/programs')
  .get(protect, getPrograms)
  .post(protect, adminOnly, createProgram);

router.route('/programs/:id')
  .put(protect, adminOnly, updateProgram)
  .delete(protect, adminOnly, deleteProgram);

// Semesters
router.route('/semesters')
  .get(protect, getSemesters)
  .post(protect, adminOnly, createSemester);

router.route('/semesters/:id')
  .put(protect, adminOnly, updateSemester)
  .delete(protect, adminOnly, deleteSemester);

// Sessions
router.route('/sessions')
  .get(protect, getSessions)
  .post(protect, adminOnly, createSession);

router.route('/sessions/:id')
  .put(protect, adminOnly, updateSession)
  .delete(protect, adminOnly, deleteSession);

module.exports = router;
