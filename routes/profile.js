const express = require('express');
const multer = require('multer');
const User = require('../models/User');
const { authenticateToken } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { body } = require('express-validator');
const router = express.Router();

const upload = multer({ dest: 'uploads/profile_pictures/' });

router.get('/', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/', authenticateToken, upload.single('profilePicture'), validate([
  body('email').optional().isEmail(),
  body('phone').optional().matches(/^\+?\d{10,15}$/)
]), async (req, res) => {
  try {
    const updates = req.body;
    if (req.file) updates.profilePicture = req.file.path;
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select('-password');
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;