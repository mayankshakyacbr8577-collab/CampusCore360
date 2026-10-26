const express = require('express');
const router = express.Router();
const {
  getResults,
  getStudentResults,
  createResult,
  updateResult,
  deleteResult
} = require('../controllers/resultController');
const { protect } = require('../middleware/auth');

router.route('/')
  .get(protect, getResults)
  .post(protect, createResult);

router.route('/student/:studentId')
  .get(protect, getStudentResults);

router.route('/:id')
  .put(protect, updateResult)
  .delete(protect, deleteResult);

module.exports = router;
