const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');

const generateToken = (id) => {
  // Ensure JWT_EXPIRES_IN has a fallback value to prevent issues if not set in .env
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1h', // Added a default expiration of 1 hour
  });
};

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
  const { username, email, password, display_name, theme_preference } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ message: 'Please enter all required fields: username, email, and password' });
  }

  try {
    // Check if user already exists
    const userExists = await pool.query('SELECT user_id FROM users WHERE email = $1 OR username = $2', [email, username]);

    if (userExists.rows.length > 0) {
      return res.status(400).json({ message: 'User with that email or username already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Insert user into database
    const newUser = await pool.query(
      `INSERT INTO users (username, email, password_hash, display_name, theme_preference)
       VALUES ($1, $2, $3, $4, $5) RETURNING user_id, username, email, display_name, theme_preference, created_at`,
      [username, email, password_hash, display_name || username, theme_preference || 'system']
    );

    const user = newUser.rows[0];

    res.status(201).json({
      user_id: user.user_id,
      username: user.username,
      email: user.email,
      display_name: user.display_name,
      theme_preference: user.theme_preference,
      token: generateToken(user.user_id),
    });
  } catch (error) {
    console.error('Error during user registration:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

// @desc    Authenticate a user
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Please enter both email and password' });
  }

  try {
    // Check for user email
    const userResult = await pool.query('SELECT user_id, username, email, password_hash, display_name, theme_preference FROM users WHERE email = $1', [email]);

    const user = userResult.rows[0];

    if (user && (await bcrypt.compare(password, user.password_hash))) {
      // Update last_login_at
      await pool.query('UPDATE users SET last_login_at = NOW() WHERE user_id = $1', [user.user_id]);

      res.json({
        user_id: user.user_id,
        username: user.username,
        email: user.email,
        display_name: user.display_name,
        theme_preference: user.theme_preference,
        token: generateToken(user.user_id),
      });
    } else {
      res.status(400).json({ message: 'Invalid credentials' });
    }
  } catch (error) {
    console.error('Error during user login:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  // req.user is set by the protect middleware
  if (req.user) {
    res.json(req.user);
  } else {
    res.status(404).json({ message: 'User not found' });
  }
};

module.exports = {
  registerUser,
  loginUser,
  getMe,
};
