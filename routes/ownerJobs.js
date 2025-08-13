const express = require('express');
const router = express.Router();
const Job = require('../models/job');
const { authenticateToken } = require('../middleware/auth');

// Get all jobs posted by owner
router.get('/', authenticateToken, async (req, res) => {
  try {
    const jobs = await Job.find({ ownerId: req.user.id });
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching jobs', error });
  }
});

// Create a new job
router.post('/', authenticateToken, async (req, res) => {
  try {
    const newJob = new Job({
      ...req.body,
      ownerId: req.user.id,
      status: 'active',
      createdAt: new Date()
    });
    const savedJob = await newJob.save();
    res.status(201).json(savedJob);
  } catch (error) {
    res.status(400).json({ message: 'Error creating job', error });
  }
});

// Get job details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const job = await Job.findOne({ _id: req.params.id, ownerId: req.user.id });
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }
    res.json(job);
  } catch (error) {
    res.status(404).json({ message: 'Job not found', error });
  }
});

// Update job details
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const updatedJob = await Job.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.user.id },
      { ...req.body, updatedAt: new Date() },
      { new: true }
    );
    if (!updatedJob) {
      return res.status(404).json({ message: 'Job not found' });
    }
    res.json(updatedJob);
  } catch (error) {
    res.status(400).json({ message: 'Error updating job', error });
  }
});

// Delete job
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const job = await Job.findOneAndDelete({ _id: req.params.id, ownerId: req.user.id });
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }
    res.json({ message: 'Job deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting job', error });
  }
});

// Update job status (active/inactive/closed)
router.patch('/:id/status', authenticateToken, async (req, res) => {
  try {
    const { status } = req.body;
    const updatedJob = await Job.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.user.id },
      { status, updatedAt: new Date() },
      { new: true }
    );
    if (!updatedJob) {
      return res.status(404).json({ message: 'Job not found' });
    }
    res.json(updatedJob);
  } catch (error) {
    res.status(400).json({ message: 'Error updating job status', error });
  }
});

module.exports = router;
