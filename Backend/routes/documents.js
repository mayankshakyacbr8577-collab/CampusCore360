const express = require('express');
const router = express.Router();
const {
  uploadMiddleware,
  uploadDocument,
  getDocuments,
  getDocument,
  getDocumentFile,
  deleteDocument
} = require('../controllers/documentController');
const { protect, authorize } = require('../middleware/auth');

// All routes require login
router.use(protect);

// Upload — admin & faculty only (students cannot upload)
router.route('/')
  .get(getDocuments)
  .post(authorize('admin', 'faculty'), uploadMiddleware, uploadDocument);

// Single document metadata
router.route('/:id')
  .get(getDocument)
  .delete(deleteDocument);

// Authenticated file download/preview
router.route('/:id/file')
  .get(getDocumentFile);

module.exports = router;
