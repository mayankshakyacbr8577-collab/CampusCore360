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
const { protect } = require('../middleware/auth');

// Departments
router.route('/departments')
  .get(protect, getDepartments)
  .post(protect, createDepartment);

router.route('/departments/:id')
  .put(protect, updateDepartment)
  .delete(protect, deleteDepartment);

// Programs
router.route('/programs')
  .get(protect, getPrograms)
  .post(protect, createProgram);

router.route('/programs/:id')
  .put(protect, updateProgram)
  .delete(protect, deleteProgram);

// Semesters
router.route('/semesters')
  .get(protect, getSemesters)
  .post(protect, createSemester);

router.route('/semesters/:id')
  .put(protect, updateSemester)
  .delete(protect, deleteSemester);

// Sessions
router.route('/sessions')
  .get(protect, getSessions)
  .post(protect, createSession);

router.route('/sessions/:id')
  .put(protect, updateSession)
  .delete(protect, deleteSession);

module.exports = router;
