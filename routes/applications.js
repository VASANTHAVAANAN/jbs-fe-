const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { isStudent, isOwner, isAdmin } = require('../middleware/roleAuth');
const {
  createApplication,
  getApplicationsByInternship,
  getApplicationsByStudent,
  getApplicationById,
  updateApplicationStatus,
  addMessage,
  scheduleInterview,
  withdrawApplication,
  getApplicationStats
} = require('../controllers/applicationController');

// @route   GET /api/applications/stats
// @desc    Get application statistics (Admin only)
// @access  Private (Admin)
router.get('/stats', authenticate, isAdmin, getApplicationStats);

// @route   GET /api/applications/internship/:internshipId
// @desc    Get applications for internship
// @access  Private (Internship owner or Admin)
router.get('/internship/:internshipId', authenticate, getApplicationsByInternship);

// @route   GET /api/applications/student/:studentId
// @desc    Get applications by student
// @access  Private (Student own applications or Admin)
router.get('/student/:studentId', authenticate, getApplicationsByStudent);

// @route   POST /api/applications
// @desc    Create new application
// @access  Private (Student only)
router.post('/', authenticate, isStudent, createApplication);

// @route   GET /api/applications/:id
// @desc    Get application by ID
// @access  Private (Application participants only)
router.get('/:id', authenticate, getApplicationById);

// @route   PUT /api/applications/:id/status
// @desc    Update application status
// @access  Private (Internship owner or Admin)
router.put('/:id/status', authenticate, updateApplicationStatus);

// @route   POST /api/applications/:id/message
// @desc    Add message to application
// @access  Private (Application participants only)
router.post('/:id/message', authenticate, addMessage);

// @route   PUT /api/applications/:id/interview
// @desc    Schedule interview
// @access  Private (Internship owner only)
router.put('/:id/interview', authenticate, scheduleInterview);

// @route   PUT /api/applications/:id/withdraw
// @desc    Withdraw application
// @access  Private (Student only - own applications)
router.put('/:id/withdraw', authenticate, isStudent, withdrawApplication);

// Test route for development
router.get('/test', (req, res) => {
  res.json({ 
    success: true,
    message: 'Applications routes working!',
    routes: [
      'GET /api/applications/stats - Get application statistics (Admin)',
      'GET /api/applications/internship/:internshipId - Get applications for internship (Owner)',
      'GET /api/applications/student/:studentId - Get student\'s applications (Student)',
      'POST /api/applications - Create new application (Student)',
      'GET /api/applications/:id - Get single application (Participants)',
      'PUT /api/applications/:id/status - Update application status (Owner)',
      'POST /api/applications/:id/message - Add message to application (Participants)',
      'PUT /api/applications/:id/interview - Schedule interview (Owner)',
      'PUT /api/applications/:id/withdraw - Withdraw application (Student)'
    ]
  });
});

// Health check for application system
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Application management system is healthy',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
