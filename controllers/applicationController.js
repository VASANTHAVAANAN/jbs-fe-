const Application = require('../models/Application');
const Internship = require('../models/Internship');
const User = require('../models/User');
const ApiResponse = require('../utils/response');
const Validators = require('../utils/validators');
const DatabaseUtils = require('../utils/database');

// @desc    Create new application
// @route   POST /api/applications
// @access  Private (Student only)
const createApplication = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { internshipId, coverLetter, additionalDocuments } = req.body;

    // Validation rules
    const validationRules = {
      internshipId: { required: true, type: 'objectId' },
      coverLetter: { required: false, maxLength: 1000, sanitize: true }
    };

    const validation = Validators.validateAndClean(req.body, validationRules);
    
    if (!validation.isValid) {
      return ApiResponse.validationError(res, validation.errors);
    }

    // Check if internship exists and is active
    const internship = await Internship.findById(internshipId);
    
    if (!internship) {
      return ApiResponse.notFound(res, 'Internship not found');
    }

    if (internship.status !== 'Active') {
      return ApiResponse.badRequest(res, 'This internship is no longer accepting applications');
    }

    if (new Date() > internship.applicationDeadline) {
      return ApiResponse.badRequest(res, 'Application deadline has passed');
    }

    // Check if student already applied
    const existingApplication = await Application.findOne({
      internshipId,
      studentId
    });

    if (existingApplication) {
      return ApiResponse.conflict(res, 'You have already applied for this internship');
    }

    // Get student details
    const student = await User.findById(studentId);
    
    // Create application
    const applicationData = {
      internshipId,
      studentId,
      studentName: student.profile.name,
      studentEmail: student.email,
      studentPhone: student.profile.phone,
      resumeUrl: student.profile.resume || '',
      education: student.profile.education || '',
      skills: student.profile.skills || [],
      coverLetter: coverLetter || '',
      additionalDocuments: additionalDocuments || [],
      status: 'Applied'
    };

    const application = new Application(applicationData);
    await application.save();

    // Update internship applications array
    await Internship.findByIdAndUpdate(
      internshipId,
      { $push: { applications: application._id } }
    );

    // Populate internship details for response
    await application.populate('internshipId', 'title companyId description location stipend');

    ApiResponse.created(res, { application }, 'Application submitted successfully');

  } catch (error) {
    console.error('Create application error:', error);
    ApiResponse.serverError(res, 'Failed to submit application');
  }
};

// @desc    Get applications by internship
// @route   GET /api/applications/internship/:internshipId
// @access  Private (Owner of internship or Admin)
const getApplicationsByInternship = async (req, res) => {
  try {
    const { internshipId } = req.params;
    const {
      page = 1,
      limit = 10,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    if (!Validators.isValidObjectId(internshipId)) {
      return ApiResponse.badRequest(res, 'Invalid internship ID');
    }

    // Check if internship exists and user has permission
    const internship = await Internship.findById(internshipId);
    
    if (!internship) {
      return ApiResponse.notFound(res, 'Internship not found');
    }

    // Check authorization (owner of internship or admin)
    if (internship.companyId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only view applications for your own internships');
    }

    // Build filters
    const filters = { internshipId };
    if (status) {
      filters.status = status;
    }

    // Pagination options
    const paginationOptions = DatabaseUtils.getPaginationOptions(page, limit);
    const sortOptions = DatabaseUtils.buildSortOptions(sortBy, sortOrder);

    // Get applications with student details
    const applications = await Application.find(filters)
      .populate('studentId', 'profile.name profile.email profile.phone profile.avatar profile.education profile.skills')
      .populate('internshipId', 'title companyId')
      .sort(sortOptions)
      .limit(paginationOptions.limit)
      .skip(paginationOptions.skip);

    // Get total count for pagination
    const total = await Application.countDocuments(filters);

    const pagination = {
      page: paginationOptions.page,
      limit: paginationOptions.limit,
      total
    };

    ApiResponse.paginated(res, applications, pagination, 'Applications retrieved successfully');

  } catch (error) {
    console.error('Get applications by internship error:', error);
    ApiResponse.serverError(res, 'Failed to get applications');
  }
};

// @desc    Get applications by student
// @route   GET /api/applications/student/:studentId
// @access  Private (Student own applications or Admin)
const getApplicationsByStudent = async (req, res) => {
  try {
    const { studentId } = req.params;
    const {
      page = 1,
      limit = 10,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    if (!Validators.isValidObjectId(studentId)) {
      return ApiResponse.badRequest(res, 'Invalid student ID');
    }

    // Check authorization (own applications or admin)
    if (req.user._id.toString() !== studentId && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only view your own applications');
    }

    // Build filters
    const filters = { studentId };
    if (status) {
      filters.status = status;
    }

    // Pagination options
    const paginationOptions = DatabaseUtils.getPaginationOptions(page, limit);
    const sortOptions = DatabaseUtils.buildSortOptions(sortBy, sortOrder);

    // Get applications with internship details
    const applications = await Application.find(filters)
      .populate('internshipId', 'title companyId description location stipend applicationDeadline status')
      .populate('internshipId.companyId', 'profile.companyName profile.companyLogo profile.verified')
      .sort(sortOptions)
      .limit(paginationOptions.limit)
      .skip(paginationOptions.skip);

    // Get total count for pagination
    const total = await Application.countDocuments(filters);

    const pagination = {
      page: paginationOptions.page,
      limit: paginationOptions.limit,
      total
    };

    ApiResponse.paginated(res, applications, pagination, 'Student applications retrieved successfully');

  } catch (error) {
    console.error('Get applications by student error:', error);
    ApiResponse.serverError(res, 'Failed to get student applications');
  }
};

// @desc    Get application by ID
// @route   GET /api/applications/:id
// @access  Private (Application owner, Internship owner, or Admin)
const getApplicationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid application ID');
    }

    const application = await Application.findById(id)
      .populate('studentId', 'profile.name profile.email profile.phone profile.avatar profile.education profile.skills')
      .populate('internshipId', 'title companyId description location stipend');

    if (!application) {
      return ApiResponse.notFound(res, 'Application not found');
    }

    // Check authorization
    const isStudent = req.user._id.toString() === application.studentId._id.toString();
    const isOwner = req.user._id.toString() === application.internshipId.companyId.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isStudent && !isOwner && !isAdmin) {
      return ApiResponse.forbidden(res, 'You do not have permission to view this application');
    }

    ApiResponse.success(res, { application }, 'Application retrieved successfully');

  } catch (error) {
    console.error('Get application by ID error:', error);
    ApiResponse.serverError(res, 'Failed to get application');
  }
};

// @desc    Update application status
// @route   PUT /api/applications/:id/status
// @access  Private (Internship owner or Admin)
const updateApplicationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid application ID');
    }

    const validStatuses = ['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected', 'Withdrawn'];
    
    if (!validStatuses.includes(status)) {
      return ApiResponse.badRequest(res, `Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    const application = await Application.findById(id)
      .populate('internshipId', 'companyId');

    if (!application) {
      return ApiResponse.notFound(res, 'Application not found');
    }

    // Check authorization (internship owner or admin)
    if (application.internshipId.companyId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only update applications for your own internships');
    }

    // Update status using the model method to track history
    await application.updateStatus(status, req.user._id, note);

    await application.populate([
      { path: 'studentId', select: 'profile.name profile.email profile.phone' },
      { path: 'internshipId', select: 'title companyId' }
    ]);

    ApiResponse.success(res, { application }, 'Application status updated successfully');

  } catch (error) {
    console.error('Update application status error:', error);
    ApiResponse.serverError(res, 'Failed to update application status');
  }
};

// @desc    Add message to application
// @route   POST /api/applications/:id/message
// @access  Private (Application participants only)
const addMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid application ID');
    }

    if (!message || message.trim().length === 0) {
      return ApiResponse.badRequest(res, 'Message content is required');
    }

    if (message.length > 1000) {
      return ApiResponse.badRequest(res, 'Message cannot exceed 1000 characters');
    }

    const application = await Application.findById(id)
      .populate('internshipId', 'companyId');

    if (!application) {
      return ApiResponse.notFound(res, 'Application not found');
    }

    // Check authorization (student who applied or internship owner)
    const isStudent = req.user._id.toString() === application.studentId.toString();
    const isOwner = req.user._id.toString() === application.internshipId.companyId.toString();

    if (!isStudent && !isOwner) {
      return ApiResponse.forbidden(res, 'You can only send messages for applications you are involved in');
    }

    // Add message
    const messageData = {
      senderId: req.user._id.toString(),
      senderName: req.user.profile.name,
      senderType: req.user.role === 'student' ? 'student' : 'owner',
      message: message.trim()
    };

    await application.addMessage(messageData);

    await application.populate([
      { path: 'studentId', select: 'profile.name profile.email' },
      { path: 'internshipId', select: 'title companyId' }
    ]);

    ApiResponse.success(res, { application }, 'Message added successfully');

  } catch (error) {
    console.error('Add message error:', error);
    ApiResponse.serverError(res, 'Failed to add message');
  }
};

// @desc    Schedule interview
// @route   PUT /api/applications/:id/interview
// @access  Private (Internship owner only)
const scheduleInterview = async (req, res) => {
  try {
    const { id } = req.params;
    const { scheduledDate, scheduledTime, interviewType, meetingLink, location, interviewer, notes } = req.body;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid application ID');
    }

    // Validation
    if (!scheduledDate || !scheduledTime) {
      return ApiResponse.badRequest(res, 'Scheduled date and time are required');
    }

    if (!['Phone', 'Video', 'In-person', 'Technical'].includes(interviewType)) {
      return ApiResponse.badRequest(res, 'Invalid interview type');
    }

    const application = await Application.findById(id)
      .populate('internshipId', 'companyId');

    if (!application) {
      return ApiResponse.notFound(res, 'Application not found');
    }

    // Check authorization (internship owner only)
    if (application.internshipId.companyId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only schedule interviews for your own internships');
    }

    // Update interview details
    application.interviewDetails = {
      scheduledDate: new Date(scheduledDate),
      scheduledTime,
      interviewType,
      meetingLink: meetingLink || '',
      location: location || '',
      interviewer: interviewer || req.user.profile.name,
      notes: notes || ''
    };

    // Update status to Interview Scheduled
    await application.updateStatus('Interview Scheduled', req.user._id, 'Interview scheduled');

    await application.populate([
      { path: 'studentId', select: 'profile.name profile.email profile.phone' },
      { path: 'internshipId', select: 'title companyId' }
    ]);

    ApiResponse.success(res, { application }, 'Interview scheduled successfully');

  } catch (error) {
    console.error('Schedule interview error:', error);
    ApiResponse.serverError(res, 'Failed to schedule interview');
  }
};

// @desc    Withdraw application
// @route   PUT /api/applications/:id/withdraw
// @access  Private (Student only - own applications)
const withdrawApplication = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid application ID');
    }

    const application = await Application.findById(id);

    if (!application) {
      return ApiResponse.notFound(res, 'Application not found');
    }

    // Check authorization (student who applied)
    if (application.studentId.toString() !== req.user._id.toString()) {
      return ApiResponse.forbidden(res, 'You can only withdraw your own applications');
    }

    // Check if application can be withdrawn
    if (['Selected', 'Rejected', 'Withdrawn'].includes(application.status)) {
      return ApiResponse.badRequest(res, 'This application cannot be withdrawn');
    }

    // Update status to withdrawn
    await application.updateStatus('Withdrawn', req.user._id, 'Application withdrawn by student');

    await application.populate([
      { path: 'internshipId', select: 'title companyId' }
    ]);

    ApiResponse.success(res, { application }, 'Application withdrawn successfully');

  } catch (error) {
    console.error('Withdraw application error:', error);
    ApiResponse.serverError(res, 'Failed to withdraw application');
  }
};

// @desc    Get application statistics
// @route   GET /api/applications/stats
// @access  Private (Admin only)
const getApplicationStats = async (req, res) => {
  try {
    const totalApplications = await Application.countDocuments();
    
    const statusStats = await Application.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    const recentApplications = await Application.countDocuments({
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    });

    const conversionStats = await Application.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          shortlisted: {
            $sum: {
              $cond: [{ $in: ['$status', ['Shortlisted', 'Interview Scheduled', 'Selected']] }, 1, 0]
            }
          },
          selected: {
            $sum: {
              $cond: [{ $eq: ['$status', 'Selected'] }, 1, 0]
            }
          }
        }
      }
    ]);

    const stats = {
      total: totalApplications,
      recent: recentApplications,
      byStatus: statusStats.reduce((acc, curr) => {
        acc[curr._id] = curr.count;
        return acc;
      }, {}),
      conversionRate: conversionStats[0] ? {
        shortlistRate: ((conversionStats[0].shortlisted / conversionStats[0].total) * 100).toFixed(2),
        selectionRate: ((conversionStats[0].selected / conversionStats[0].total) * 100).toFixed(2)
      } : { shortlistRate: 0, selectionRate: 0 }
    };

    ApiResponse.success(res, stats, 'Application statistics retrieved successfully');

  } catch (error) {
    console.error('Get application stats error:', error);
    ApiResponse.serverError(res, 'Failed to get application statistics');
  }
};

module.exports = {
  createApplication,
  getApplicationsByInternship,
  getApplicationsByStudent,
  getApplicationById,
  updateApplicationStatus,
  addMessage,
  scheduleInterview,
  withdrawApplication,
  getApplicationStats
};
