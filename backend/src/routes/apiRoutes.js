const express = require('express');
const userRoutes = require('./userRoutes');
const chatRoomRoutes = require('./chatRoomRoutes');
const messageRoutes = require('./messageRoutes');

const router = express.Router();

// Mount feature-specific routers
router.use('/users', userRoutes);
router.use('/chat-rooms', chatRoomRoutes);
// Message routes are nested under chat-rooms conceptually, but for REST,
// it's common to have them directly under /api/messages or /api/chat-rooms/:roomId/messages
// I've structured messageRoutes to handle /:roomId/messages, so it will be mounted like this:
router.use('/chat-rooms', messageRoutes); // This means routes like /api/chat-rooms/:roomId/messages

module.exports = router;
