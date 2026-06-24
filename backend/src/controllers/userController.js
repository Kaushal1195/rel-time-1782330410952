const pool = require('../db');

// @desc    Get all users (excluding sensitive info)
// @route   GET /api/users
// @access  Private (requires authentication)
const getUsers = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT user_id, username, display_name, profile_picture_url, last_seen_at FROM users ORDER BY username ASC'
    );
    res.status(200).json(result.rows);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ message: 'Server error fetching users' });
  }
};

// @desc    Get a single user's profile by ID
// @route   GET /api/users/:userId
// @access  Private (requires authentication)
const getUserProfile = async (req, res) => {
  const { userId } = req.params;
  try {
    const result = await pool.query(
      'SELECT user_id, username, display_name, profile_picture_url, last_seen_at FROM users WHERE user_id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error(`Error fetching user profile for ${userId}:`, error);
    res.status(500).json({ message: 'Server error fetching user profile' });
  }
};

// @desc    Update authenticated user's theme preference
// @route   PUT /api/users/me/theme
// @access  Private (requires authentication)
const updateThemePreference = async (req, res) => {
  const { theme_preference } = req.body;
  const userId = req.user.user_id; // From authMiddleware

  if (!theme_preference || !['light', 'dark', 'system'].includes(theme_preference)) {
    return res.status(400).json({ message: 'Invalid theme preference. Must be "light", "dark", or "system".' });
  }

  try {
    const result = await pool.query(
      'UPDATE users SET theme_preference = $1, updated_at = NOW() WHERE user_id = $2 RETURNING user_id, theme_preference',
      [theme_preference, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json({
      message: 'Theme preference updated successfully',
      theme_preference: result.rows[0].theme_preference,
    });
  } catch (error) {
    console.error(`Error updating theme preference for user ${userId}:`, error);
    res.status(500).json({ message: 'Server error updating theme preference' });
  }
};

// @desc    Update user's last_seen_at timestamp
// @route   PUT /api/users/me/last-seen
// @access  Private (requires authentication)
// This endpoint can be called periodically by the frontend to update online status.
const updateLastSeen = async (req, res) => {
  const userId = req.user.user_id; // From authMiddleware

  try {
    await pool.query(
      'UPDATE users SET last_seen_at = NOW() WHERE user_id = $1',
      [userId]
    );
    res.status(200).json({ message: 'Last seen updated' });
  } catch (error) {
    console.error(`Error updating last seen for user ${userId}:`, error);
    res.status(500).json({ message: 'Server error updating last seen' });
  }
};


module.exports = {
  getUsers,
  getUserProfile,
  updateThemePreference,
  updateLastSeen,
};
