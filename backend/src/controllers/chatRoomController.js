const pool = require('../db');

// Helper function to check if a DM room already exists between two users
const findExistingDirectMessageRoom = async (user1Id, user2Id) => {
  // Ensure user1Id is always smaller than user2Id for consistent lookup
  const [id1, id2] = user1Id < user2Id ? [user1Id, user2Id] : [user2Id, user1Id];

  const result = await pool.query(
    `SELECT cr.room_id
     FROM chat_rooms cr
     JOIN room_participants rp1 ON cr.room_id = rp1.room_id
     JOIN room_participants rp2 ON cr.room_id = rp2.room_id
     WHERE cr.type = 'direct'
       AND rp1.user_id = $1 AND rp2.user_id = $2
       AND rp1.user_id != rp2.user_id`, // Ensure it's not a self-DM (though schema prevents this with UNIQUE(room_id, user_id))
    [id1, id2]
  );
  return result.rows[0];
};

// @desc    Create a new chat room (group or direct)
// @route   POST /api/chat-rooms
// @access  Private
const createChatRoom = async (req, res) => {
  const { name, type, participantIds, is_private = false } = req.body;
  const creatorId = req.user.user_id; // Corrected from req.user.u

  if (!type || !['direct', 'group'].includes(type)) {
    return res.status(400).json({ message: 'Invalid or missing room type. Must be "direct" or "group".' });
  }

  if (!participantIds || !Array.isArray(participantIds) || participantIds.length === 0) {
    return res.status(400).json({ message: 'Participant IDs are required.' });
  }

  // Ensure creator is always a participant
  if (!participantIds.includes(creatorId)) {
    participantIds.push(creatorId);
  }

  // Remove duplicates and ensure all participants are valid numbers
  const uniqueParticipantIds = [...new Set(participantIds)].map(Number);
  if (uniqueParticipantIds.some(isNaN)) {
    return res.status(400).json({ message: 'All participant IDs must be valid numbers.' });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN'); // Start transaction

    let roomId;
    let roomDetails;

    if (type === 'direct') {
      if (uniqueParticipantIds.length !== 2) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Direct message rooms must have exactly two participants.' });
      }

      const [user1Id, user2Id] = uniqueParticipantIds;
      const existingRoom = await findExistingDirectMessageRoom(user1Id, user2Id);

      if (existingRoom) {
        await client.query('ROLLBACK');
        return res.status(200).json({ message: 'Direct message room already exists.', room_id: existingRoom.room_id });
      }

      const roomResult = await client.query(
        'INSERT INTO chat_rooms (type, created_by) VALUES ($1, $2) RETURNING room_id, type, created_at',
        [type, creatorId]
      );
      roomId = roomResult.rows[0].room_id;
      roomDetails = roomResult.rows[0];

    } else if (type === 'group') {
      if (!name || name.trim() === '') {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Group chat rooms require a name.' });
      }
      if (uniqueParticipantIds.length < 2) { // A group needs at least 2 participants (creator + 1 other)
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Group chat rooms must have at least two participants.' });
      }

      const roomResult = await client.query(
        'INSERT INTO chat_rooms (name, type, is_private, created_by) VALUES ($1, $2, $3, $4) RETURNING room_id, name, type, is_private, created_at',
        [name, type, is_private, creatorId]
      );
      roomId = roomResult.rows[0].room_id;
      roomDetails = roomResult.rows[0];
    }

    // Add participants to the room
    const participantInsertPromises = uniqueParticipantIds.map(pId =>
      client.query('INSERT INTO room_participants (room_id, user_id, joined_at) VALUES ($1, $2, NOW())', [roomId, pId])
    );
    await Promise.all(participantInsertPromises);

    await client.query('COMMIT'); // Commit transaction

    res.status(201).json({
      message: `${type === 'direct' ? 'Direct message' : 'Group'} room created successfully.`,
      room: {
        ...roomDetails,
        participants: uniqueParticipantIds,
      },
    });

  } catch (error) {
    if (client) {
      await client.query('ROLLBACK'); // Rollback transaction on error
    }
    console.error('Error creating chat room:', error);
    res.status(500).json({ message: 'Server error creating chat room.' });
  } finally {
    if (client) {
      client.release(); // Release client back to the pool
    }
  }
};

// @desc    Get chat rooms for the authenticated user
// @route   GET /api/chat-rooms
// @access  Private
const getUserChatRooms = async (req, res) => {
  const userId = req.user.user_id;

  try {
    const result = await pool.query(
      `SELECT
         cr.room_id,
         cr.name,
         cr.type,
         cr.is_private,
         cr.created_at,
         cr.created_by,
         (SELECT COUNT(*) FROM room_participants WHERE room_id = cr.room_id) AS participant_count,
         (SELECT json_agg(json_build_object('user_id', u.user_id, 'username', u.username, 'display_name', u.display_name, 'profile_picture_url', u.profile_picture_url))
          FROM room_participants rp
          JOIN users u ON rp.user_id = u.user_id
          WHERE rp.room_id = cr.room_id) AS participants
       FROM chat_rooms cr
       JOIN room_participants rp ON cr.room_id = rp.room_id
       WHERE rp.user_id = $1
       ORDER BY cr.created_at DESC`,
      [userId]
    );

    res.status(200).json(result.rows);
  } catch (error) {
    console.error(`Error fetching chat rooms for user ${userId}:`, error);
    res.status(500).json({ message: 'Server error fetching chat rooms.' });
  }
};

// @desc    Get messages for a specific chat room
// @route   GET /api/chat-rooms/:roomId/messages
// @access  Private (only if user is a participant)
const getRoomMessages = async (req, res) => {
  const { roomId } = req.params;
  const userId = req.user.user_id;
  const { limit = 50, offset = 0 } = req.query; // Pagination

  try {
    // First, check if the user is a participant of the room
    const participantCheck = await pool.query(
      'SELECT 1 FROM room_participants WHERE room_id = $1 AND user_id = $2',
      [roomId, userId]
    );

    if (participantCheck.rows.length === 0) {
      return res.status(403).json({ message: 'Not authorized to view messages in this room.' });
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
         m.timestamp,
         m.message_type,
         m.is_edited,
         m.is_deleted
       FROM messages m
       JOIN users u ON m.sender_id = u.user_id
       WHERE m.room_id = $1
       ORDER BY m.timestamp DESC
       LIMIT $2 OFFSET $3`,
      [roomId, limit, offset]
    );

    res.status(200).json(messagesResult.rows);
  } catch (error) {
    console.error(`Error fetching messages for room ${roomId}:`, error);
    res.status(500).json({ message: 'Server error fetching messages.' });
  }
};

// @desc    Send a message to a chat room
// @route   POST /api/chat-rooms/:roomId/messages
// @access  Private (only if user is a participant)
const sendMessage = async (req, res) => {
  const { roomId } = req.params;
  const { content, message_type = 'text' } = req.body;
  const senderId = req.user.user_id;

  if (!content || content.trim() === '') {
    return res.status(400).json({ message: 'Message content cannot be empty.' });
  }

  try {
    // First, check if the user is a participant of the room
    const participantCheck = await pool.query(
      'SELECT 1 FROM room_participants WHERE room_id = $1 AND user_id = $2',
      [roomId, senderId]
    );

    if (participantCheck.rows.length === 0) {
      return res.status(403).json({ message: 'Not authorized to send messages in this room.' });
    }

    const messageResult = await pool.query(
      `INSERT INTO messages (room_id, sender_id, content, message_type)
       VALUES ($1, $2, $3, $4)
       RETURNING message_id, room_id, sender_id, content, timestamp, message_type`,
      [roomId, senderId, content, message_type]
    );

    res.status(201).json({
      message: 'Message sent successfully.',
      message_data: messageResult.rows[0],
    });
  } catch (error) {
    console.error(`Error sending message to room ${roomId}:`, error);
    res.status(500).json({ message: 'Server error sending message.' });
  }
};

// @desc    Update a message in a chat room
// @route   PUT /api/chat-rooms/:roomId/messages/:messageId
// @access  Private (only if user is the sender)
const updateMessage = async (req, res) => {
  const { roomId, messageId } = req.params;
  const { content } = req.body;
  const userId = req.user.user_id;

  if (!content || content.trim() === '') {
    return res.status(400).json({ message: 'Message content cannot be empty.' });
  }

  try {
    // Check if the user is the sender of the message
    const messageCheck = await pool.query(
      'SELECT sender_id FROM messages WHERE message_id = $1 AND room_id = $2',
      [messageId, roomId]
    );

    if (messageCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Message not found.' });
    }

    if (messageCheck.rows[0].sender_id !== userId) {
      return res.status(403).json({ message: 'Not authorized to update this message.' });
    }

    const updateResult = await pool.query(
      `UPDATE messages SET content = $1, is_edited = TRUE, timestamp = NOW()
       WHERE message_id = $2 AND room_id = $3
       RETURNING message_id, content, is_edited, timestamp`,
      [content, messageId, roomId]
    );

    res.status(200).json({
      message: 'Message updated successfully.',
      message_data: updateResult.rows[0],
    });
  } catch (error) {
    console.error(`Error updating message ${messageId} in room ${roomId}:`, error);
    res.status(500).json({ message: 'Server error updating message.' });
  }
};

// @desc    Delete a message from a chat room
// @route   DELETE /api/chat-rooms/:roomId/messages/:messageId
// @access  Private (only if user is the sender or room admin/moderator - assuming sender for now)
const deleteMessage = async (req, res) => {
  const { roomId, messageId } = req.params;
  const userId = req.user.user_id;

  try {
    // Check if the user is the sender of the message
    const messageCheck = await pool.query(
      'SELECT sender_id FROM messages WHERE message_id = $1 AND room_id = $2',
      [messageId, roomId]
    );

    if (messageCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Message not found.' });
    }

    if (messageCheck.rows[0].sender_id !== userId) {
      return res.status(403).json({ message: 'Not authorized to delete this message.' });
    }

    // Soft delete the message
    await pool.query(
      'UPDATE messages SET is_deleted = TRUE, content = $1, timestamp = NOW() WHERE message_id = $2 AND room_id = $3',
      ['This message has been deleted.', messageId, roomId] // Replace content with a placeholder
    );

    res.status(200).json({ message: 'Message deleted successfully.' });
  } catch (error) {
    console.error(`Error deleting message ${messageId} in room ${roomId}:`, error);
    res.status(500).json({ message: 'Server error deleting message.' });
  }
};

// @desc    Add a participant to a chat room (group only)
// @route   POST /api/chat-rooms/:roomId/participants
// @access  Private (only if user is room admin/creator)
const addParticipant = async (req, res) => {
  const { roomId } = req.params;
  const { userId: newParticipantId } = req.body; // userId of the new participant
  const adminId = req.user.user_id;

  if (!newParticipantId) {
    return res.status(400).json({ message: 'New participant ID is required.' });
  }

  try {
    // Check if the room exists and if the current user is authorized to add participants (e.g., creator)
    const roomCheck = await pool.query(
      'SELECT type, created_by FROM chat_rooms WHERE room_id = $1',
      [roomId]
    );

    if (roomCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Chat room not found.' });
    }

    const room = roomCheck.rows[0];

    if (room.type === 'direct') {
      return res.status(400).json({ message: 'Cannot add participants to a direct message room.' });
    }

    if (room.created_by !== adminId) {
      // Extend this logic for actual admin/moderator roles if implemented
      return res.status(403).json({ message: 'Not authorized to add participants to this room.' });
    }

    // Check if the new participant already exists in the room
    const existingParticipant = await pool.query(
      'SELECT 1 FROM room_participants WHERE room_id = $1 AND user_id = $2',
      [roomId, newParticipantId]
    );

    if (existingParticipant.rows.length > 0) {
      return res.status(409).json({ message: 'User is already a participant in this room.' });
    }

    // Check if newParticipantId is a valid user
    const userExists = await pool.query('SELECT 1 FROM users WHERE user_id = $1', [newParticipantId]);
    if (userExists.rows.length === 0) {
      return res.status(404).json({ message: 'New participant user not found.' });
    }

    await pool.query(
      'INSERT INTO room_participants (room_id, user_id, joined_at) VALUES ($1, $2, NOW())',
      [roomId, newParticipantId]
    );

    res.status(200).json({ message: 'Participant added successfully.' });
  } catch (error) {
    console.error(`Error adding participant ${newParticipantId} to room ${roomId}:`, error);
    res.status(500).json({ message: 'Server error adding participant.' });
  }
};

// @desc    Remove a participant from a chat room (group only)
// @route   DELETE /api/chat-rooms/:roomId/participants/:participantId
// @access  Private (only if user is room admin/creator or the participant themselves)
const removeParticipant = async (req, res) => {
  const { roomId, participantId } = req.params;
  const currentUserId = req.user.user_id;

  try {
    // Check if the room exists and if the current user is authorized to remove participants
    const roomCheck = await pool.query(
      'SELECT type, created_by FROM chat_rooms WHERE room_id = $1',
      [roomId]
    );

    if (roomCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Chat room not found.' });
    }

    const room = roomCheck.rows[0];

    if (room.type === 'direct') {
      return res.status(400).json({ message: 'Cannot remove participants from a direct message room.' });
    }

    // Authorization: Creator can remove anyone, participant can remove themselves
    if (room.created_by !== currentUserId && Number(participantId) !== currentUserId) {
      return res.status(403).json({ message: 'Not authorized to remove this participant.' });
    }

    // Prevent creator from removing themselves if they are the only one left
    if (Number(participantId) === room.created_by) {
      const participantCountResult = await pool.query(
        'SELECT COUNT(*) FROM room_participants WHERE room_id = $1',
        [roomId]
      );
      if (parseInt(participantCountResult.rows[0].count) === 1) {
        return res.status(400).json({ message: 'Cannot remove the last participant from a group chat. Delete the room instead.' });
      }
    }

    const deleteResult = await pool.query(
      'DELETE FROM room_participants WHERE room_id = $1 AND user_id = $2 RETURNING *',
      [roomId, participantId]
    );

    if (deleteResult.rows.length === 0) {
      return res.status(404).json({ message: 'Participant not found in this room.' });
    }

    res.status(200).json({ message: 'Participant removed successfully.' });
  } catch (error) {
    console.error(`Error removing participant ${participantId} from room ${roomId}:`, error);
    res.status(500).json({ message: 'Server error removing participant.' });
  }
};


module.exports = {
  createChatRoom,
  getUserChatRooms,
  getRoomMessages,
  sendMessage,
  updateMessage,
  deleteMessage,
  addParticipant,
  removeParticipant,
};
