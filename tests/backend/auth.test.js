// Assuming an Express.js backend with JWT authentication and a database abstraction layer.
// We'll mock database interactions and JWT functions for unit testing.

const request = require('supertest');
const app = require('../../src/app'); // Assuming your Express app is exported from src/app.js
const db = require('../../src/models'); // Mocked database models
const jwt = require('jsonwebtoken'); // Mocked JWT library
const bcrypt = require('bcryptjs'); // Mocked bcrypt library

// Mock database models and their methods
jest.mock('../../src/models', () => ({
  User: {
    findOne: jest.fn(),
    create: jest.fn(),
  },
}));

// Mock bcrypt functions
jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

// Mock JWT functions
jest.mock('jsonwebtoken', () => ({
  sign: jest.fn(),
}));

describe('User Authentication & Management', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  describe('POST /api/auth/register', () => {
    it('should successfully register a new user and return a token', async () => {
      const mockUser = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com',
        password: 'hashedpassword',
      };

      db.User.findOne.mockResolvedValue(null); // User does not exist
      bcrypt.hash.mockResolvedValue('hashedpassword');
      db.User.create.mockResolvedValue(mockUser);
      jwt.sign.mockReturnValue('mock_jwt_token');

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'testuser',
          email: 'test@example.com',
          password: 'Password123!',
        });

      expect(res.statusCode).toEqual(201);
      expect(res.body).toHaveProperty('token', 'mock_jwt_token');
      expect(res.body).toHaveProperty('user');
      expect(res.body.user).toHaveProperty('username', 'testuser');
      expect(db.User.findOne).toHaveBeenCalledWith({
        where: {
          username: 'testuser'
        }
      });
      expect(db.User.findOne).toHaveBeenCalledWith({
        where: {
          email: 'test@example.com'
        }
      });
      expect(bcrypt.hash).toHaveBeenCalledWith('Password123!', expect.any(Number));
      expect(db.User.create).toHaveBeenCalledWith(expect.objectContaining({
        username: 'testuser',
        email: 'test@example.com',
        password: 'hashedpassword',
      }));
      expect(jwt.sign).toHaveBeenCalledWith({
        userId: mockUser.id
      }, expect.any(String), expect.any(Object));
    });

    it('should return 409 if username already exists', async () => {
      db.User.findOne.mockResolvedValueOnce({
        username: 'existinguser'
      }); // Username exists

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'existinguser',
          email: 'new@example.com',
          password: 'Password123!',
        });

      expect(res.statusCode).toEqual(409);
      expect(res.body).toHaveProperty('message', 'Username already taken.');
      expect(db.User.create).not.toHaveBeenCalled();
    });

    it('should return 409 if email already exists', async () => {
      db.User.findOne.mockResolvedValueOnce(null); // Username does not exist
      db.User.findOne.mockResolvedValueOnce({
        email: 'existing@example.com'
      }); // Email exists

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'newuser',
          email: 'existing@example.com',
          password: 'Password123!',
        });

      expect(res.statusCode).toEqual(409);
      expect(res.body).toHaveProperty('message', 'Email already registered.');
      expect(db.User.create).not.toHaveBeenCalled();
    });

    it('should return 400 for invalid email format', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'testuser',
          email: 'invalid-email',
          password: 'Password123!',
        });

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('message');
      expect(res.body.message).toContain('Invalid email format');
      expect(db.User.create).not.toHaveBeenCalled();
    });

    it('should return 400 for password not meeting complexity requirements', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'testuser',
          email: 'test@example.com',
          password: 'weak', // Too short, no special chars, etc.
        });

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('message');
      expect(res.body.message).toContain('Password must be at least 8 characters long'); // Example validation message
      expect(db.User.create).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/login', () => {
    it('should successfully log in a user and return a token', async () => {
      const mockUser = {
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com',
        password: 'hashedpassword',
      };

      db.User.findOne.mockResolvedValue(mockUser);
      bcrypt.compare.mockResolvedValue(true); // Password matches
      jwt.sign.mockReturnValue('mock_jwt_token');

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'testuser',
          password: 'Password123!',
        });

      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('token', 'mock_jwt_token');
      expect(res.body).toHaveProperty('user');
      expect(res.body.user).toHaveProperty('username', 'testuser');
      expect(db.User.findOne).toHaveBeenCalledWith({
        where: {
          username: 'testuser'
        }
      });
      expect(bcrypt.compare).toHaveBeenCalledWith('Password123!', 'hashedpassword');
      expect(jwt.sign).toHaveBeenCalledWith({
        userId: mockUser.id
      }, expect.any(String), expect.any(Object));
    });

    it('should return 401 for invalid username', async () => {
      db.User.findOne.mockResolvedValue(null); // User not found

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'nonexistent',
          password: 'Password123!',
        });

      expect(res.statusCode).toEqual(401);
      expect(res.body).toHaveProperty('message', 'Invalid credentials');
      expect(bcrypt.compare).not.toHaveBeenCalled();
      expect(jwt.sign).not.toHaveBeenCalled();
    });

    it('should return 401 for incorrect password', async () => {
      const mockUser = {
        id: 'user123',
        username: 'testuser',
        password: 'hashedpassword',
      };

      db.User.findOne.mockResolvedValue(mockUser);
      bcrypt.compare.mockResolvedValue(false); // Password does not match

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'testuser',
          password: 'WrongPassword!',
        });

      expect(res.statusCode).toEqual(401);
      expect(res.body).toHaveProperty('message', 'Invalid credentials');
      expect(bcrypt.compare).toHaveBeenCalledWith('WrongPassword!', 'hashedpassword');
      expect(jwt.sign).not.toHaveBeenCalled();
    });
  });
});
