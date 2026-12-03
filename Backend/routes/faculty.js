const express = require('express');
const router = express.Router();
const {
  getFaculty,
  getFacultyMember,
  getMyFaculty,
  createFaculty,
  updateFaculty,
  deleteFaculty
} = require('../controllers/facultyController');
const { protect, authorize } = require('../middleware/auth');

// All faculty routes require login
router.use(protect);

// Get own linked faculty profile (must be before /:id)
router.get('/me', authorize('admin', 'faculty'), getMyFaculty);

// Get all faculty
router.get('/', authorize('admin', 'faculty'), getFaculty);

// Get single faculty
router.get('/:id', authorize('admin', 'faculty'), getFacultyMember);

// Create faculty
router.post('/', authorize('admin'), createFaculty);

// Update faculty
router.put('/:id', authorize('admin'), updateFaculty);

// Delete faculty
router.delete('/:id', authorize('admin'), deleteFaculty);

module.exports = router;
