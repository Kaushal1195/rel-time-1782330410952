const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  createChatRoom,
  getUserChatRooms,
  getChatRoomDetails,
  addParticipant,
  removeParticipant,
  getRoomParticipants,
} = require('../controllers/chatRoomController');

const router = express.Router();

// All chat room routes require authentication
router.use(protect);

router.post('/', createChatRoom); // Create a new chat room (group or direct)
router.get('/', getUserChatRooms); // Get all chat rooms the user is a part of
router.get('/:roomId', getChatRoomDetails); // Get details of a specific chat room

router.post('/:roomId/participants', addParticipant); // Add a participant to a group chat
router.delete('/:roomId/participants/:userIdToRemove', removeParticipant); // Remove a participant from a group chat (or leave)
router.get('/:roomId/participants', getRoomParticipants); // Get participants of a specific chat room

module.exports = router;
