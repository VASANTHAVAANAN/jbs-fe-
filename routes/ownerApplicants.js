const express = require('express');
const router = express.Router();
const Application = require('../models/Application');
const { authenticateToken } = require('../middleware/auth');

// Get all applicants for a specific job
router.get('/job/:jobId', authenticateToken, async (req, res) => {
  try {
    const applications = await Application.find({ jobId: req.params.jobId })
      .populate('userId', 'name email qualification experience')
      .sort({ createdAt: -1 });
    res.json(applications);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching applicants', error });
  }
});

// Get applicant details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const application = await Application.findById(req.params.id)
      .populate('userId', 'name email qualification experience')
      .populate('jobId');
    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }
    res.json(application);
  } catch (error) {
    res.status(404).json({ message: 'Application not found', error });
  }
});

// Update application status (shortlisted/rejected/hired)
router.patch('/:id/status', authenticateToken, async (req, res) => {
  try {
    const { status, feedback } = req.body;
    const updatedApplication = await Application.findByIdAndUpdate(
      req.params.id,
      { 
        status,
        feedback,
        updatedAt: new Date(),
        statusUpdatedBy: req.user.id
      },
      { new: true }
    );
    if (!updatedApplication) {
      return res.status(404).json({ message: 'Application not found' });
    }
    res.json(updatedApplication);
  } catch (error) {
    res.status(400).json({ message: 'Error updating application status', error });
  }
});

// Add interview feedback
router.post('/:id/feedback', authenticateToken, async (req, res) => {
  try {
    const { interviewFeedback, interviewDate, interviewTime } = req.body;
    const updatedApplication = await Application.findByIdAndUpdate(
      req.params.id,
      {
        $push: {
          interviews: {
            feedback: interviewFeedback,
            date: interviewDate,
            time: interviewTime,
            interviewer: req.user.id
          }
        },
        updatedAt: new Date()
      },
      { new: true }
    );
    if (!updatedApplication) {
      return res.status(404).json({ message: 'Application not found' });
    }
    res.json(updatedApplication);
  } catch (error) {
    res.status(400).json({ message: 'Error adding interview feedback', error });
  }
});

// Schedule interview
router.post('/:id/schedule', authenticateToken, async (req, res) => {
  try {
    const { date, time, type, location, notes } = req.body;
    const updatedApplication = await Application.findByIdAndUpdate(
      req.params.id,
      {
        $push: {
          interviews: {
            date,
            time,
            type,
            location,
            notes,
            status: 'scheduled',
            scheduledBy: req.user.id
          }
        },
        status: 'interview_scheduled',
        updatedAt: new Date()
      },
      { new: true }
    );
    if (!updatedApplication) {
      return res.status(404).json({ message: 'Application not found' });
    }
    res.json(updatedApplication);
  } catch (error) {
    res.status(400).json({ message: 'Error scheduling interview', error });
  }
});

module.exports = router;
