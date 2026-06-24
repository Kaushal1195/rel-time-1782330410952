const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { getUsers, getUserProfile, updateThemePreference, updateLastSeen } = require('../controllers/userController');

const router = express.Router();

// All user routes require authentication
router.use(protect);

router.get('/', getUsers); // Get all users
router.get('/:userId', getUserProfile); // Get a specific user's profile
router.put('/me/theme', updateThemePreference); // Update logged-in user's theme preference
router.put('/me/last-seen', updateLastSeen); // Update logged-in user's last seen timestamp

module.exports = router;
