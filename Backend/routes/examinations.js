const express = require('express');
const router = express.Router();
const {
  getExaminations,
  getExamination,
  createExamination,
  updateExamination,
  deleteExamination
} = require('../controllers/examinationController');
const { protect } = require('../middleware/auth');

router.route('/')
  .get(protect, getExaminations)
  .post(protect, createExamination);

router.route('/:id')
  .get(protect, getExamination)
  .put(protect, updateExamination)
  .delete(protect, deleteExamination);

module.exports = router;
