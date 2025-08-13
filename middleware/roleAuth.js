const ApiResponse = require('../utils/response');

// Role-based access control middleware
const authorize = (...roles) => {
  return (req, res, next) => {
    // Check if user is authenticated
    if (!req.user) {
      return ApiResponse.unauthorized(res, 'Access denied. Please log in.');
    }

    // Check if user has required role
    if (!roles.includes(req.user.role)) {
      return ApiResponse.forbidden(res, `Access denied. Required role: ${roles.join(' or ')}`);
    }

    next();
  };
};

// Check if user is student
const isStudent = (req, res, next) => {
  if (!req.user) {
    return ApiResponse.unauthorized(res, 'Access denied. Please log in.');
  }

  if (req.user.role !== 'student') {
    return ApiResponse.forbidden(res, 'Access denied. Student access required.');
  }

  next();
};

// Check if user is owner
const isOwner = (req, res, next) => {
  if (!req.user) {
    return ApiResponse.unauthorized(res, 'Access denied. Please log in.');
  }

  if (req.user.role !== 'owner') {
    return ApiResponse.forbidden(res, 'Access denied. Business owner access required.');
  }

  next();
};

// Check if user is admin
const isAdmin = (req, res, next) => {
  if (!req.user) {
    return ApiResponse.unauthorized(res, 'Access denied. Please log in.');
  }

  if (req.user.role !== 'admin') {
    return ApiResponse.forbidden(res, 'Access denied. Admin access required.');
  }

  next();
};

// Check if user is owner or admin
const isOwnerOrAdmin = (req, res, next) => {
  if (!req.user) {
    return ApiResponse.unauthorized(res, 'Access denied. Please log in.');
  }

  if (!['owner', 'admin'].includes(req.user.role)) {
    return ApiResponse.forbidden(res, 'Access denied. Owner or Admin access required.');
  }

  next();
};

// Check if user owns the resource or is admin
const isOwnerOfResourceOrAdmin = (resourceOwnerField = 'userId') => {
  return (req, res, next) => {
    if (!req.user) {
      return ApiResponse.unauthorized(res, 'Access denied. Please log in.');
    }

    // Admin can access everything
    if (req.user.role === 'admin') {
      return next();
    }

    // Check if user owns the resource
    const resourceOwnerId = req.params.userId || req.body[resourceOwnerField] || req.query[resourceOwnerField];
    
    if (req.user._id.toString() !== resourceOwnerId) {
      return ApiResponse.forbidden(res, 'Access denied. You can only access your own resources.');
    }

    next();
  };
};

// Check if user can access internship (owner of internship or admin)
const canAccessInternship = async (req, res, next) => {
  if (!req.user) {
    return ApiResponse.unauthorized(res, 'Access denied. Please log in.');
  }

  // Admin can access everything
  if (req.user.role === 'admin') {
    return next();
  }

  // For internship-related operations, check if user owns the internship
  // This will be implemented when we have the internship data available
  next();
};

// Verify account ownership or admin access
const verifyAccountAccess = (req, res, next) => {
  if (!req.user) {
    return ApiResponse.unauthorized(res, 'Access denied. Please log in.');
  }

  const targetUserId = req.params.id || req.params.userId;
  
  // Admin can access any account
  if (req.user.role === 'admin') {
    return next();
  }

  // User can only access their own account
  if (req.user._id.toString() !== targetUserId) {
    return ApiResponse.forbidden(res, 'Access denied. You can only access your own account.');
  }

  next();
};

module.exports = {
  authorize,
  isStudent,
  isOwner,
  isAdmin,
  isOwnerOrAdmin,
  isOwnerOfResourceOrAdmin,
  canAccessInternship,
  verifyAccountAccess
};
