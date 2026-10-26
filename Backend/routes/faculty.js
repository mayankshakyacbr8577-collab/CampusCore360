const express = require('express');
const router = express.Router();
const {
  getFaculty,
  getFacultyMember,
  createFaculty,
  updateFaculty,
  deleteFaculty
} = require('../controllers/facultyController');
const { protect } = require('../middleware/auth');

router.route('/')
  .get(protect, getFaculty)
  .post(protect, createFaculty);

router.route('/:id')
  .get(protect, getFacultyMember)
  .put(protect, updateFaculty)
  .delete(protect, deleteFaculty);

module.exports = router;
