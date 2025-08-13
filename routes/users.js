const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { isAdmin, verifyAccountAccess } = require('../middleware/roleAuth');
const {
  getProfile,
  updateProfile,
  getUserById,
  getAllUsers,
  updateUserStatus,
  verifyUser,
  deleteUser,
  getUserStats
} = require('../controllers/userController');

// @route   GET /api/users/profile
// @desc    Get current user profile
// @access  Private
router.get('/profile', authenticate, getProfile);

// @route   PUT /api/users/profile
// @desc    Update current user profile
// @access  Private
router.put('/profile', authenticate, updateProfile);

// @route   GET /api/users/stats
// @desc    Get user statistics (Admin only)
// @access  Private (Admin)
router.get('/stats', authenticate, isAdmin, getUserStats);

// @route   GET /api/users
// @desc    Get all users with pagination (Admin only)
// @access  Private (Admin)
router.get('/', authenticate, isAdmin, getAllUsers);

// @route   GET /api/users/:id
// @desc    Get user by ID
// @access  Private (Admin or own profile)
router.get('/:id', authenticate, verifyAccountAccess, getUserById);

// @route   PUT /api/users/:id/status
// @desc    Update user active status (Admin only)
// @access  Private (Admin)
router.put('/:id/status', authenticate, isAdmin, updateUserStatus);

// @route   PUT /api/users/:id/verify
// @desc    Verify/unverify user account (Admin only)
// @access  Private (Admin)
router.put('/:id/verify', authenticate, isAdmin, verifyUser);

// @route   DELETE /api/users/:id
// @desc    Delete user account (Admin only)
// @access  Private (Admin)
router.delete('/:id', authenticate, isAdmin, deleteUser);

// Test route for development
router.get('/test', (req, res) => {
  res.json({ 
    success: true,
    message: 'Users routes working!',
    routes: [
      'GET /api/users/profile - Get current user profile (Protected)',
      'PUT /api/users/profile - Update current user profile (Protected)',
      'GET /api/users/stats - Get user statistics (Admin)',
      'GET /api/users - Get all users with pagination (Admin)',
      'GET /api/users/:id - Get user by ID (Admin or own profile)',
      'PUT /api/users/:id/status - Update user status (Admin)',
      'PUT /api/users/:id/verify - Verify user account (Admin)',
      'DELETE /api/users/:id - Delete user account (Admin)'
    ]
  });
});

// Health check for user system
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'User management system is healthy',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
