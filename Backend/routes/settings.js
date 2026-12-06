const express = require('express');
const router = express.Router();
const {
  getProfile,
  updateProfile,
  updatePreferences,
  changePassword,
  getSystemSettings,
  updateSystemSettings,
} = require('../controllers/settingsController');
const { protect, authorize } = require('../middleware/auth');
const { uploadMiddleware, uploadAvatar, deleteAvatar } = require('../controllers/avatarController');

router.route('/profile').get(protect, getProfile).put(protect, updateProfile);
router.post('/avatar', protect, uploadMiddleware, uploadAvatar);
router.delete('/avatar', protect, deleteAvatar);
router.route('/preferences').put(protect, updatePreferences);
router.route('/password').put(protect, changePassword);
router.route('/system').get(protect, getSystemSettings).put(protect, authorize('admin'), updateSystemSettings);

module.exports = router;
