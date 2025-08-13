const express = require('express');
const router = express.Router();
const Internship = require('../models/Internship');
const ApiResponse = require('../utils/response');
const { body, validationResult } = require('express-validator');

// Validation middleware
const validateInternship = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('company').trim().notEmpty().withMessage('Company name is required'),
  body('location').trim().notEmpty().withMessage('Location is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('stipend').isNumeric().withMessage('Stipend must be a number'),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.badRequest(res, 'Validation error', errors.array());
    }
    next();
  }
];

// Get all internships (public)
router.get('/', async (req, res) => {
  try {
    const { searchQuery, category, stipendRange, type, duration } = req.query;
    const filters = { status: 'active' };
    
    if (searchQuery) {
      filters.$or = [
        { title: { $regex: searchQuery, $options: 'i' } },
        { company: { $regex: searchQuery, $options: 'i' } },
        { location: { $regex: searchQuery, $options: 'i' } }
      ];
    }
    
    if (category) filters.category = category;
    if (stipendRange) {
      const [min, max] = stipendRange.split('-').map(Number);
      filters.stipend = max ? { $gte: min, $lte: max } : { $gte: min };
    }
    if (type) filters.type = type;
    if (duration) filters.duration = duration;

    const internships = await Internship.find(filters)
      .sort({ createdAt: -1 })
      .populate('ownerId', 'name companyName');
    
    return ApiResponse.success(res, internships);
  } catch (error) {
    console.error('Error fetching internships:', error);
    return ApiResponse.serverError(res, 'Error fetching internships');
  }
});

// Get single internship
router.get('/:id', async (req, res) => {
  try {
    const internship = await Internship.findById(req.params.id)
      .populate('ownerId', 'name companyName');
    
    if (!internship) {
      return ApiResponse.notFound(res, 'Internship not found');
    }
    
    return ApiResponse.success(res, internship);
  } catch (error) {
    console.error('Error fetching internship:', error);
    return ApiResponse.serverError(res, 'Error fetching internship');
  }
});

// Create new internship (protected)
router.post('/', validateInternship, async (req, res) => {
  try {
    const internship = new Internship({
      ...req.body,
      ownerId: req.user._id,
      status: 'active',
      createdAt: new Date()
    });
    
    await internship.save();
    return ApiResponse.created(res, internship, 'Internship created successfully');
  } catch (error) {
    console.error('Error creating internship:', error);
    return ApiResponse.serverError(res, 'Error creating internship');
  }
});

// Update internship (protected)
router.put('/:id', validateInternship, async (req, res) => {
  try {
    const internship = await Internship.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.user._id },
      {
        ...req.body,
        updatedAt: new Date()
      },
      { new: true }
    );
    
    if (!internship) {
      return ApiResponse.notFound(res, 'Internship not found');
    }
    
    return ApiResponse.success(res, internship, 'Internship updated successfully');
  } catch (error) {
    console.error('Error updating internship:', error);
    return ApiResponse.serverError(res, 'Error updating internship');
  }
});

// Delete internship (protected)
router.delete('/:id', async (req, res) => {
  try {
    const internship = await Internship.findOneAndDelete({
      _id: req.params.id,
      ownerId: req.user._id
    });
    
    if (!internship) {
      return ApiResponse.notFound(res, 'Internship not found');
    }
    
    return ApiResponse.success(res, null, 'Internship deleted successfully');
  } catch (error) {
    console.error('Error deleting internship:', error);
    return ApiResponse.serverError(res, 'Error deleting internship');
  }
});

module.exports = router;