const express = require('express');
const router = express.Router();
const {
  getCourses,
  getCourse,
  createCourse,
  updateCourse,
  deleteCourse
} = require('../controllers/courseController');
const { protect, authorize } = require('../middleware/auth');
const adminOnly = authorize('admin');

router.route('/')
  .get(protect, getCourses)
  .post(protect, adminOnly, createCourse);

router.route('/:id')
  .get(protect, getCourse)
  .put(protect, adminOnly, updateCourse)
  .delete(protect, adminOnly, deleteCourse);

module.exports = router;
