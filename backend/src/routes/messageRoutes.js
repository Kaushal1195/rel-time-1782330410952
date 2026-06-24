const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { getMessagesInRoom, sendMessage, markMessageAsRead } = require('../controllers/messageController');

const router = express.Router();

// All message routes require authentication
router.use(protect);

router.get('/:roomId/messages', getMessagesInRoom); // Get messages for a specific chat room
router.post('/:roomId/messages', sendMessage); // Send a new message to a chat room
router.put('/:roomId/messages/read', markMessageAsRead); // Mark messages as read in a chat room

module.exports = router;
