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

console.log('Faculty routes file loaded');

// All faculty routes require login
router.use(protect);

// Get all faculty
router.get('/', getFaculty);

// Get single faculty
router.get('/:id', getFacultyMember);

// Create faculty
router.post('/', createFaculty);

// Update faculty
router.put('/:id', updateFaculty);

// Delete faculty
router.delete('/:id', deleteFaculty);

module.exports = router;
