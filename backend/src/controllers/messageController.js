const pool = require('../db');

// @desc    Get messages for a specific chat room
// @route   GET /api/chat-rooms/:roomId/messages
// @access  Private (only if user is a participant)
const getMessagesInRoom = async (req, res) => {
  const { roomId } = req.params;
  const userId = req.user.user_id;
  const limit = parseInt(req.query.limit) || 50; // Default to 50 messages
  const offset = parseInt(req.query.offset) || 0; // Default offset 0 for pagination

  try {
    // First, check if the user is a participant of the room
    const participantCheck = await pool.query(
      'SELECT room_id FROM room_participants WHERE room_id = $1 AND user_id = $2 AND left_at IS NULL',
      [roomId, userId]
    );

    if (participantCheck.rows.length === 0) {
      return res.status(403).json({ message: 'You are not a participant of this chat room.' });
    }

    const messagesResult = await pool.query(
      `SELECT
         m.message_id,
         m.room_id,
         m.sender_id,
         u.username AS sender_username,
         u.display_name AS sender_display_name,
         u.profile_picture_url AS sender_profile_picture_url,
         m.content,
         m.sent_at,
         m.edited_at,
         m.deleted_at,
         m.message_type
       FROM messages m
       JOIN users u ON m.sender_id = u.user_id
       WHERE m.room_id = $1 AND m.deleted_at IS NULL
       ORDER BY m.sent_at DESC
       LIMIT $2 OFFSET $3`,
      [roomId, limit, offset]
    );

    // Messages are ordered DESC, so reverse them for chronological display on frontend
    res.status(200).json(messagesResult.rows.reverse());
  } catch (error) {
    console.error(`Error fetching messages for room ${roomId}:`, error);
    res.status(500).json({ message: 'Server error fetching messages' });
  }
};

// @desc    Send a new message to a chat room
// @route   POST /api/chat-rooms/:roomId/messages
// @access  Private (only if user is a participant)
const sendMessage = async (req, res) => {
  const { roomId } = req.params;
  const { content, message_type = 'text' } = req.body;
  const senderId = req.user.user_id;

  if (!content || content.trim() === '') {
    return res.status(400).json({ message: 'Message content cannot be empty.' });
  }
  if (!['text', 'image', 'file', 'system'].includes(message_type)) {
    return res.status(400).json({ message: 'Invalid message type.' });
  }

  try {
    // First, check if the user is a participant of the room and has not left
    const participantCheck = await pool.query(
      'SELECT room_id FROM room_participants WHERE room_id = $1 AND user_id = $2 AND left_at IS NULL',
      [roomId, senderId]
    );

    if (participantCheck.rows.length === 0) {
      return res.status(403).json({ message: 'You are not a participant of this chat room or have left.' });
    }

    const messageResult = await pool.query(
      `INSERT INTO messages (room_id, sender_id, content, message_type)
       VALUES ($1, $2, $3, $4)
       RETURNING message_id, room_id, sender_id, content, sent_at, message_type`,
      [roomId, senderId, content, message_type]
    );

    const newMessage = messageResult.rows[0];

    // Optionally, fetch sender details to return a complete message object
    const senderDetails = await pool.query(
      'SELECT username, display_name, profile_picture_url FROM users WHERE user_id = $1',
      [senderId]
    );

    res.status(201).json({
      ...newMessage,
      sender_username: senderDetails.rows[0].username,
      sender_display_name: senderDetails.rows[0].display_name,
      sender_profile_picture_url: senderDetails.rows[0].profile_picture_url,
    });
  } catch (error) {
    console.error(`Error sending message to room ${roomId} by user ${senderId}:`, error);
    res.status(500).json({ message: 'Server error sending message' });
  }
};

// @desc    Mark a message as read for the authenticated user in a specific room
// @route   PUT /api/chat-rooms/:roomId/messages/read
// @access  Private (only if user is a participant)
const markMessageAsRead = async (req, res) => {
  const { roomId } = req.params;
  const { messageId } = req.body; // The ID of the last message read
  const userId = req.user.user_id;

  if (!messageId) {
    return res.status(400).json({ message: 'Message ID is required to mark as read.' });
  }

  try {
    // First, check if the user is a participant of the room
    const participantCheck = await pool.query(
      'SELECT room_id FROM room_participants WHERE room_id = $1 AND user_id = $2 AND left_at IS NULL',
      [roomId, userId]
    );

    if (participantCheck.rows.length === 0) {
      return res.status(403).json({ message: 'You are not a participant of this chat room.' });
    }

    // Update the last_read_message_id for the user in this room
    const result = await pool.query(
      `UPDATE room_participants
       SET last_read_message_id = $1, updated_at = NOW()
       WHERE room_id = $2 AND user_id = $3
       RETURNING room_id, user_id, last_read_message_id`,
      [messageId, roomId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Participant entry not found for this room and user.' });
    }

    res.status(200).json({ message: 'Messages marked as read successfully.', data: result.rows[0] });
  } catch (error) {
    console.error(`Error marking messages as read for user ${userId} in room ${roomId}:`, error);
    res.status(500).json({ message: 'Server error marking messages as read' });
  }
};

module.exports = {
  getMessagesInRoom,
  sendMessage,
  markMessageAsRead,
};
