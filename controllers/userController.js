const User = require('../models/User');
const ApiResponse = require('../utils/response');
const Validators = require('../utils/validators');
const DatabaseUtils = require('../utils/database');

// @desc    Get user profile
// @route   GET /api/users/profile
// @access  Private
const getProfile = async (req, res) => {
  try {
    const user = req.user.getPublicProfile();
    ApiResponse.success(res, { user }, 'Profile retrieved successfully');
  } catch (error) {
    console.error('Get profile error:', error);
    ApiResponse.serverError(res, 'Failed to get profile');
  }
};

// @desc    Update user profile
// @route   PUT /api/users/profile
// @access  Private
const updateProfile = async (req, res) => {
  try {
    const { profile } = req.body;
    const userId = req.user._id;

    // Validation rules
    const validationRules = {
      'profile.name': { required: false, minLength: 2, maxLength: 50, sanitize: true },
      'profile.phone': { required: false, type: 'phone' },
      'profile.avatar': { required: false, type: 'url' }
    };

    // Add role-specific validation
    if (req.user.role === 'student') {
      validationRules['profile.education'] = { required: false, minLength: 2, sanitize: true };
      validationRules['profile.skills'] = { required: false };
      validationRules['profile.resume'] = { required: false, type: 'url' };
    } else if (req.user.role === 'owner') {
      validationRules['profile.companyName'] = { required: false, minLength: 2, sanitize: true };
      validationRules['profile.businessType'] = { required: false, minLength: 2, sanitize: true };
      validationRules['profile.companyDescription'] = { required: false, sanitize: true };
      validationRules['profile.website'] = { required: false, type: 'url' };
      validationRules['profile.companyLogo'] = { required: false, type: 'url' };
    }

    // Validate input
    const validation = Validators.validateAndClean(req.body, validationRules);
    
    if (!validation.isValid) {
      return ApiResponse.validationError(res, validation.errors);
    }

    // Update user profile
    const updateData = {};
    if (profile) {
      Object.keys(profile).forEach(key => {
        if (profile[key] !== undefined && profile[key] !== null) {
          updateData[`profile.${key}`] = profile[key];
        }
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      return ApiResponse.notFound(res, 'User not found');
    }

    const userResponse = updatedUser.getPublicProfile();
    ApiResponse.success(res, { user: userResponse }, 'Profile updated successfully');

  } catch (error) {
    console.error('Update profile error:', error);
    ApiResponse.serverError(res, 'Failed to update profile');
  }
};

// @desc    Get user by ID
// @route   GET /api/users/:id
// @access  Private (Admin or own profile)
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid user ID');
    }

    const user = await User.findById(id);
    
    if (!user) {
      return ApiResponse.notFound(res, 'User not found');
    }

    const userResponse = user.getPublicProfile();
    ApiResponse.success(res, { user: userResponse }, 'User retrieved successfully');

  } catch (error) {
    console.error('Get user by ID error:', error);
    ApiResponse.serverError(res, 'Failed to get user');
  }
};

// @desc    Get all users (Admin only)
// @route   GET /api/users
// @access  Private (Admin)
const getAllUsers = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      role,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      isActive
    } = req.query;

    // Build filters
    const filters = {};
    
    if (role && Validators.isValidRole(role)) {
      filters.role = role;
    }
    
    if (isActive !== undefined) {
      filters.isActive = isActive === 'true';
    }

    // Build search query
    let searchQuery = {};
    if (search) {
      searchQuery = DatabaseUtils.buildSearchQuery(search, [
        'profile.name',
        'profile.companyName',
        'email'
      ]);
    }

    // Combine filters and search
    const query = { ...filters, ...searchQuery };

    // Pagination options
    const paginationOptions = DatabaseUtils.getPaginationOptions(page, limit);
    const sortOptions = DatabaseUtils.buildSortOptions(sortBy, sortOrder);

    // Get users with pagination
    const users = await User.find(query)
      .select('-password -emailVerificationToken -passwordResetToken -passwordResetExpires')
      .sort(sortOptions)
      .limit(paginationOptions.limit)
      .skip(paginationOptions.skip);

    // Get total count for pagination
    const total = await User.countDocuments(query);

    const pagination = {
      page: paginationOptions.page,
      limit: paginationOptions.limit,
      total
    };

    ApiResponse.paginated(res, users, pagination, 'Users retrieved successfully');

  } catch (error) {
    console.error('Get all users error:', error);
    ApiResponse.serverError(res, 'Failed to get users');
  }
};

// @desc    Update user status (Admin only)
// @route   PUT /api/users/:id/status
// @access  Private (Admin)
const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid user ID');
    }

    if (typeof isActive !== 'boolean') {
      return ApiResponse.badRequest(res, 'isActive must be a boolean value');
    }

    const user = await User.findByIdAndUpdate(
      id,
      { isActive },
      { new: true }
    );

    if (!user) {
      return ApiResponse.notFound(res, 'User not found');
    }

    const userResponse = user.getPublicProfile();
    ApiResponse.success(res, { user: userResponse }, `User ${isActive ? 'activated' : 'deactivated'} successfully`);

  } catch (error) {
    console.error('Update user status error:', error);
    ApiResponse.serverError(res, 'Failed to update user status');
  }
};

// @desc    Verify user account (Admin only)
// @route   PUT /api/users/:id/verify
// @access  Private (Admin)
const verifyUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid user ID');
    }

    const user = await User.findById(id);
    
    if (!user) {
      return ApiResponse.notFound(res, 'User not found');
    }

    if (user.role !== 'owner') {
      return ApiResponse.badRequest(res, 'Only business owners can be verified');
    }

    user.profile.verified = !user.profile.verified;
    await user.save();

    const userResponse = user.getPublicProfile();
    ApiResponse.success(res, { user: userResponse }, `User ${user.profile.verified ? 'verified' : 'unverified'} successfully`);

  } catch (error) {
    console.error('Verify user error:', error);
    ApiResponse.serverError(res, 'Failed to verify user');
  }
};

// @desc    Delete user account (Admin only)
// @route   DELETE /api/users/:id
// @access  Private (Admin)
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid user ID');
    }

    // Don't allow admin to delete themselves
    if (id === req.user._id.toString()) {
      return ApiResponse.badRequest(res, 'You cannot delete your own account');
    }

    const user = await User.findByIdAndDelete(id);
    
    if (!user) {
      return ApiResponse.notFound(res, 'User not found');
    }

    ApiResponse.success(res, null, 'User deleted successfully');

  } catch (error) {
    console.error('Delete user error:', error);
    ApiResponse.serverError(res, 'Failed to delete user');
  }
};

// @desc    Get user statistics (Admin only)
// @route   GET /api/users/stats
// @access  Private (Admin)
const getUserStats = async (req, res) => {
  try {
    const stats = await User.aggregate([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 },
          active: {
            $sum: {
              $cond: [{ $eq: ['$isActive', true] }, 1, 0]
            }
          },
          verified: {
            $sum: {
              $cond: [{ $eq: ['$profile.verified', true] }, 1, 0]
            }
          }
        }
      }
    ]);

    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const recentUsers = await User.countDocuments({
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    });

    const response = {
      total: totalUsers,
      active: activeUsers,
      recentRegistrations: recentUsers,
      byRole: stats.reduce((acc, curr) => {
        acc[curr._id] = {
          total: curr.count,
          active: curr.active,
          verified: curr.verified
        };
        return acc;
      }, {})
    };

    ApiResponse.success(res, response, 'User statistics retrieved successfully');

  } catch (error) {
    console.error('Get user stats error:', error);
    ApiResponse.serverError(res, 'Failed to get user statistics');
  }
};

module.exports = {
  getProfile,
  updateProfile,
  getUserById,
  getAllUsers,
  updateUserStatus,
  verifyUser,
  deleteUser,
  getUserStats
};
