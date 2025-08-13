const Internship = require('../models/Internship');
const Application = require('../models/Application');
const User = require('../models/User');
const ApiResponse = require('../utils/response');
const Validators = require('../utils/validators');
const DatabaseUtils = require('../utils/database');

// @desc    Get all active internships (for students)
// @route   GET /api/internships
// @access  Public
const getAllInternships = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      internshipType,
      location,
      skills,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filters
    const filters = { status: 'Active', applicationDeadline: { $gt: new Date() } };
    
    if (internshipType) {
      filters.internshipType = internshipType;
    }
    
    if (location && location !== 'all') {
      filters.location = new RegExp(location, 'i');
    }
    
    if (skills) {
      const skillArray = Array.isArray(skills) ? skills : skills.split(',');
      filters.skillsRequired = { $in: skillArray.map(skill => new RegExp(skill, 'i')) };
    }

    // Build search query
    let searchQuery = {};
    if (search) {
      searchQuery = DatabaseUtils.buildSearchQuery(search, [
        'title',
        'description',
        'skillsRequired',
        'location'
      ]);
    }

    // Combine filters and search
    const query = { ...filters, ...searchQuery };

    // Pagination options
    const paginationOptions = DatabaseUtils.getPaginationOptions(page, limit);
    const sortOptions = DatabaseUtils.buildSortOptions(sortBy, sortOrder);

    // Get internships with company details
    const internships = await Internship.find(query)
      .populate('companyId', 'profile.companyName profile.companyLogo profile.verified profile.companyDescription')
      .sort(sortOptions)
      .limit(paginationOptions.limit)
      .skip(paginationOptions.skip);

    // Get total count for pagination
    const total = await Internship.countDocuments(query);

    const pagination = {
      page: paginationOptions.page,
      limit: paginationOptions.limit,
      total
    };

    ApiResponse.paginated(res, internships, pagination, 'Internships retrieved successfully');

  } catch (error) {
    console.error('Get all internships error:', error);
    ApiResponse.serverError(res, 'Failed to get internships');
  }
};

// @desc    Get internship by ID
// @route   GET /api/internships/:id
// @access  Public
const getInternshipById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid internship ID');
    }

    const internship = await Internship.findById(id)
      .populate('companyId', 'profile.companyName profile.companyLogo profile.verified profile.companyDescription profile.website');

    if (!internship) {
      return ApiResponse.notFound(res, 'Internship not found');
    }

    // Increment view count if internship is active
    if (internship.status === 'Active') {
      await internship.incrementViews();
    }

    ApiResponse.success(res, { internship }, 'Internship retrieved successfully');

  } catch (error) {
    console.error('Get internship by ID error:', error);
    ApiResponse.serverError(res, 'Failed to get internship');
  }
};

// @desc    Create new internship
// @route   POST /api/internships
// @access  Private (Owner only)
const createInternship = async (req, res) => {
  try {
    const ownerId = req.user._id;

    // Validation rules
    const validationRules = {
      title: { required: true, minLength: 5, maxLength: 100, sanitize: true },
      description: { required: true, minLength: 50, maxLength: 2000, sanitize: true },
      skillsRequired: { required: true },
      internshipType: { required: true, custom: (value) => ['Remote', 'On-site', 'Hybrid'].includes(value) },
      duration: { required: true, minLength: 3, sanitize: true },
      location: { required: true, minLength: 2, sanitize: true },
      stipend: { required: true, sanitize: true },
      numberOfOpenings: { required: true, type: 'number', min: 1, max: 100 },
      applicationDeadline: { required: true, type: 'futureDate' },
      'contactDetails.email': { required: true, type: 'email' },
      'contactDetails.phone': { required: true, type: 'phone' }
    };

    // Validate input
    const validation = Validators.validateAndClean(req.body, validationRules);
    
    if (!validation.isValid) {
      return ApiResponse.validationError(res, validation.errors);
    }

    const internshipData = {
      ...validation.data,
      companyId: ownerId,
      status: 'Active'
    };

    const internship = new Internship(internshipData);
    await internship.save();

    // Populate company details for response
    await internship.populate('companyId', 'profile.companyName profile.companyLogo profile.verified');

    ApiResponse.created(res, { internship }, 'Internship created successfully');

  } catch (error) {
    console.error('Create internship error:', error);
    ApiResponse.serverError(res, 'Failed to create internship');
  }
};

// @desc    Update internship
// @route   PUT /api/internships/:id
// @access  Private (Owner only - own internships)
const updateInternship = async (req, res) => {
  try {
    const { id } = req.params;
    const ownerId = req.user._id;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid internship ID');
    }

    // Find internship and check ownership
    const existingInternship = await Internship.findById(id);
    
    if (!existingInternship) {
      return ApiResponse.notFound(res, 'Internship not found');
    }

    if (existingInternship.companyId.toString() !== ownerId.toString() && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only update your own internships');
    }

    // Validation rules (all optional for updates)
    const validationRules = {
      title: { required: false, minLength: 5, maxLength: 100, sanitize: true },
      description: { required: false, minLength: 50, maxLength: 2000, sanitize: true },
      skillsRequired: { required: false },
      internshipType: { required: false, custom: (value) => ['Remote', 'On-site', 'Hybrid'].includes(value) },
      duration: { required: false, minLength: 3, sanitize: true },
      location: { required: false, minLength: 2, sanitize: true },
      stipend: { required: false, sanitize: true },
      numberOfOpenings: { required: false, type: 'number', min: 1, max: 100 },
      applicationDeadline: { required: false, type: 'futureDate' },
      'contactDetails.email': { required: false, type: 'email' },
      'contactDetails.phone': { required: false, type: 'phone' },
      status: { required: false, custom: (value) => ['Active', 'Closed', 'Draft'].includes(value) }
    };

    // Validate input
    const validation = Validators.validateAndClean(req.body, validationRules);
    
    if (!validation.isValid) {
      return ApiResponse.validationError(res, validation.errors);
    }

    // Update internship
    const updatedInternship = await Internship.findByIdAndUpdate(
      id,
      { $set: validation.data },
      { new: true, runValidators: true }
    ).populate('companyId', 'profile.companyName profile.companyLogo profile.verified');

    ApiResponse.success(res, { internship: updatedInternship }, 'Internship updated successfully');

  } catch (error) {
    console.error('Update internship error:', error);
    ApiResponse.serverError(res, 'Failed to update internship');
  }
};

// @desc    Delete internship
// @route   DELETE /api/internships/:id
// @access  Private (Owner only - own internships)
const deleteInternship = async (req, res) => {
  try {
    const { id } = req.params;
    const ownerId = req.user._id;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid internship ID');
    }

    // Find internship and check ownership
    const internship = await Internship.findById(id);
    
    if (!internship) {
      return ApiResponse.notFound(res, 'Internship not found');
    }

    if (internship.companyId.toString() !== ownerId.toString() && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only delete your own internships');
    }

    // Check if there are applications
    const applicationCount = await Application.countDocuments({ internshipId: id });
    
    if (applicationCount > 0) {
      return ApiResponse.badRequest(res, 'Cannot delete internship with existing applications. Close it instead.');
    }

    await Internship.findByIdAndDelete(id);

    ApiResponse.success(res, null, 'Internship deleted successfully');

  } catch (error) {
    console.error('Delete internship error:', error);
    ApiResponse.serverError(res, 'Failed to delete internship');
  }
};

// @desc    Get internships by owner
// @route   GET /api/internships/owner/:ownerId
// @access  Private (Owner can see own, Admin can see all)
const getInternshipsByOwner = async (req, res) => {
  try {
    const { ownerId } = req.params;
    const {
      page = 1,
      limit = 10,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    if (!Validators.isValidObjectId(ownerId)) {
      return ApiResponse.badRequest(res, 'Invalid owner ID');
    }

    // Check authorization
    if (req.user._id.toString() !== ownerId && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only view your own internships');
    }

    // Build filters
    const filters = { companyId: ownerId };
    if (status) {
      filters.status = status;
    }

    // Pagination options
    const paginationOptions = DatabaseUtils.getPaginationOptions(page, limit);
    const sortOptions = DatabaseUtils.buildSortOptions(sortBy, sortOrder);

    // Get internships with application count
    const internships = await Internship.find(filters)
      .populate('companyId', 'profile.companyName profile.companyLogo')
      .sort(sortOptions)
      .limit(paginationOptions.limit)
      .skip(paginationOptions.skip);

    // Get application counts for each internship
    const internshipsWithCounts = await Promise.all(
      internships.map(async (internship) => {
        const applicationCount = await Application.countDocuments({ internshipId: internship._id });
        return {
          ...internship.toObject(),
          applicationCount
        };
      })
    );

    // Get total count for pagination
    const total = await Internship.countDocuments(filters);

    const pagination = {
      page: paginationOptions.page,
      limit: paginationOptions.limit,
      total
    };

    ApiResponse.paginated(res, internshipsWithCounts, pagination, 'Owner internships retrieved successfully');

  } catch (error) {
    console.error('Get internships by owner error:', error);
    ApiResponse.serverError(res, 'Failed to get owner internships');
  }
};

// @desc    Update internship status
// @route   PUT /api/internships/:id/status
// @access  Private (Owner only - own internships)
const updateInternshipStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const ownerId = req.user._id;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid internship ID');
    }

    if (!['Active', 'Closed', 'Draft'].includes(status)) {
      return ApiResponse.badRequest(res, 'Invalid status. Must be Active, Closed, or Draft');
    }

    // Find internship and check ownership
    const internship = await Internship.findById(id);
    
    if (!internship) {
      return ApiResponse.notFound(res, 'Internship not found');
    }

    if (internship.companyId.toString() !== ownerId.toString() && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only update your own internships');
    }

    internship.status = status;
    await internship.save();

    await internship.populate('companyId', 'profile.companyName profile.companyLogo profile.verified');

    ApiResponse.success(res, { internship }, 'Internship status updated successfully');

  } catch (error) {
    console.error('Update internship status error:', error);
    ApiResponse.serverError(res, 'Failed to update internship status');
  }
};

// @desc    Get internship statistics
// @route   GET /api/internships/stats
// @access  Private (Admin only)
const getInternshipStats = async (req, res) => {
  try {
    const totalInternships = await Internship.countDocuments();
    const activeInternships = await Internship.countDocuments({ status: 'Active' });
    const closedInternships = await Internship.countDocuments({ status: 'Closed' });
    const totalApplications = await Application.countDocuments();
    
    const typeStats = await Internship.aggregate([
      { $group: { _id: '$internshipType', count: { $sum: 1 } } }
    ]);

    const locationStats = await Internship.aggregate([
      { $group: { _id: '$location', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    const recentInternships = await Internship.countDocuments({
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    });

    const stats = {
      total: totalInternships,
      active: activeInternships,
      closed: closedInternships,
      totalApplications,
      recentInternships,
      byType: typeStats.reduce((acc, curr) => {
        acc[curr._id] = curr.count;
        return acc;
      }, {}),
      topLocations: locationStats
    };

    ApiResponse.success(res, stats, 'Internship statistics retrieved successfully');

  } catch (error) {
    console.error('Get internship stats error:', error);
    ApiResponse.serverError(res, 'Failed to get internship statistics');
  }
};

module.exports = {
  getAllInternships,
  getInternshipById,
  createInternship,
  updateInternship,
  deleteInternship,
  getInternshipsByOwner,
  updateInternshipStatus,
  getInternshipStats
};
