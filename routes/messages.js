const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const MessageController = require('../controllers/messageController');
const ApiResponse = require('../utils/response');

// Message validation middleware
const validateMessage = [
  body('message').optional().trim(),
  body('attachments').optional().isArray(),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.badRequest(res, 'Validation error', errors.array());
    }
    next();
  }
];

// Thread validation middleware
const validateThread = [
  body('userId').notEmpty().withMessage('userId is required'),
  body('subject').optional().trim(),
  body('type').optional().isIn(['general', 'support', 'product', 'job']).withMessage('Invalid thread type'),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.badRequest(res, 'Validation error', errors.array());
    }
    next();
  }
];

// Threads
router.post('/threads', validateThread, MessageController.createOrGetThread);
router.get('/threads', MessageController.getThreads);

// Messages
router.post('/:threadId', validateMessage, MessageController.sendMessage);
router.put('/:threadId/status', MessageController.updateStatus);
router.get('/:threadId/search', MessageController.searchMessages);
router.delete('/bulk', MessageController.bulkDelete);

// Block/Unblock
router.post('/:threadId/block', MessageController.blockUser);
router.post('/:threadId/unblock', MessageController.unblockUser);

// Analytics
router.get('/analytics/summary', MessageController.analytics);

module.exports = router;