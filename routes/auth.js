const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const {
  register,
  login,
  refreshToken,
  logout,
  getMe,
  forgotPassword,
  resetPassword
} = require('../controllers/authController');

// @route   POST /api/auth/register
// @desc    Register user
// @access  Public
router.post('/register', register);

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', login);

// @route   POST /api/auth/refresh-token
// @desc    Refresh access token
// @access  Public
router.post('/refresh-token', refreshToken);

// @route   POST /api/auth/logout
// @desc    Logout user
// @access  Private
router.post('/logout', authenticateToken, logout);

// @route   GET /api/auth/me
// @desc    Get current user
// @access  Private
router.get('/me', authenticateToken, getMe);

// @route   POST /api/auth/forgot-password
// @desc    Send password reset email
// @access  Public
router.post('/forgot-password', forgotPassword);

// @route   POST /api/auth/reset-password/:token
// @desc    Reset password with token
// @access  Public
router.post('/reset-password/:token', resetPassword);

// Test route for development
router.get('/test', (req, res) => {
  res.json({ 
    success: true,
    message: 'Auth routes working!',
    routes: [
      'POST /api/auth/register - Register new user',
      'POST /api/auth/login - Login user',
      'POST /api/auth/refresh-token - Refresh access token',
      'POST /api/auth/logout - Logout user (Protected)',
      'GET /api/auth/me - Get current user (Protected)',
      'POST /api/auth/forgot-password - Request password reset',
      'POST /api/auth/reset-password/:token - Reset password with token'
    ]
  });
});

// Health check for auth system
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Authentication system is healthy',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
