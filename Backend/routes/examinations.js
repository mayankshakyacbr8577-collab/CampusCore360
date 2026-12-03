const express = require('express');
const router = express.Router();
const {
  getExaminations,
  getExamination,
  createExamination,
  updateExamination,
  deleteExamination
} = require('../controllers/examinationController');
const { protect, authorize } = require('../middleware/auth');
const staffWrite = authorize('admin', 'faculty');

// Read: all authenticated roles (students see schedule read-only)
router.route('/')
  .get(protect, getExaminations)
  .post(protect, staffWrite, createExamination);

router.route('/:id')
  .get(protect, getExamination)
  .put(protect, staffWrite, updateExamination)
  .delete(protect, staffWrite, deleteExamination);

module.exports = router;
