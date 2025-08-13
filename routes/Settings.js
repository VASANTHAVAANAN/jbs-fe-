const express = require('express');
const router = express.Router();
const Settings = require('../models/Settings');
const User = require('../models/User');
const ApiResponse = require('../utils/response');
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcrypt');

// Password validation middleware
const validatePasswordUpdate = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('New password must be at least 6 characters long')
    .matches(/^(?=.*[A-Za-z])(?=.*\d)/)
    .withMessage('Password must contain at least one letter and one number'),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.badRequest(res, 'Validation error', errors.array());
    }
    next();
  }
];

// Settings validation middleware
const validateSettings = [
  body('theme').optional().isIn(['light', 'dark', 'system']),
  body('language').optional().isIn(['en', 'es', 'fr']),
  body('notifications').optional().isBoolean(),
  body('emailNotifications').optional().isBoolean(),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.badRequest(res, 'Validation error', errors.array());
    }
    next();
  }
];

// Get user settings
router.get('/', async (req, res) => {
  try {
    const settings = await Settings.findOne({ userId: req.user._id });
    return ApiResponse.success(res, settings || {});
  } catch (error) {
    console.error('Error fetching settings:', error);
    return ApiResponse.serverError(res, 'Error fetching settings');
  }
});

// Update user settings
router.put('/', validateSettings, async (req, res) => {
  try {
    const settings = await Settings.findOneAndUpdate(
      { userId: req.user._id },
      { 
        ...req.body,
        updatedAt: new Date()
      },
      { upsert: true, new: true }
    );
    return ApiResponse.success(res, settings, 'Settings updated successfully');
  } catch (error) {
    console.error('Error updating settings:', error);
    return ApiResponse.serverError(res, 'Error updating settings');
  }
});

// Update password
router.put('/password', validatePasswordUpdate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);
    
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return ApiResponse.badRequest(res, 'Current password is incorrect');
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.passwordUpdatedAt = new Date();
    await user.save();

    return ApiResponse.success(res, null, 'Password updated successfully');
  } catch (error) {
    console.error('Error updating password:', error);
    return ApiResponse.serverError(res, 'Error updating password');
  }
});

module.exports = router;