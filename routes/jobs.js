const express = require('express');
const mongoose = require('mongoose');
const Job = require('../models/job');
const ApiResponse = require('../utils/response');
const { body, validationResult } = require('express-validator');

const router = express.Router();

// Validation middleware
const validateJob = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('company').trim().notEmpty().withMessage('Company name is required'),
  body('location').trim().notEmpty().withMessage('Location is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.badRequest(res, 'Validation error', errors.array());
    }
    next();
  }
];

// Get all jobs (public)
router.get('/', async (req, res) => {
  try {
    const jobs = await Job.find({ status: 'active' })
      .sort({ createdAt: -1 })
      .populate('ownerId', 'name companyName');
    return ApiResponse.success(res, jobs);
  } catch (error) {
    console.error('Error fetching jobs:', error);
    return ApiResponse.serverError(res, 'Error fetching jobs');
  }
});

// Create a new job
router.post('/', validateJob, async (req, res) => {
  try {
    const job = new Job({
      ...req.body,
      ownerId: req.user._id,
      status: 'active',
      createdAt: new Date()
    });
    await job.save();
    return ApiResponse.created(res, job, 'Job created successfully');
  } catch (error) {
    console.error('Error creating job:', error);
    return ApiResponse.serverError(res, 'Error creating job');
  }
});

// Update a job
router.put('/:id', validateJob, async (req, res) => {
  try {
    const job = await Job.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.user._id },
      {
        ...req.body,
        updatedAt: new Date()
      },
      { new: true, runValidators: true }
    );
    
    if (!job) {
      return ApiResponse.notFound(res, 'Job not found');
    }
    
    return ApiResponse.success(res, job, 'Job updated successfully');
  } catch (error) {
    console.error('Error updating job:', error);
    return ApiResponse.serverError(res, 'Error updating job');
  }
});

// Delete a job
router.delete('/:id', async (req, res) => {
  try {
    const job = await Job.findOneAndDelete({
      _id: req.params.id,
      ownerId: req.user._id
    });
    
    if (!job) {
      return ApiResponse.notFound(res, 'Job not found');
    }
    
    return ApiResponse.success(res, null, 'Job deleted successfully');
  } catch (error) {
    console.error('Error deleting job:', error);
    return ApiResponse.serverError(res, 'Error deleting job');
  }
});

module.exports = router;
