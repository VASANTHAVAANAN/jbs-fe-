const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const ApiResponse = require('../utils/response');
const Validators = require('../utils/validators');
const { generateToken, generateRefreshToken, verifyRefreshToken } = require('../middleware/auth');

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    const { email, password, confirmPassword, role, profile } = req.body;

    // Validation rules
    const validationRules = {
      email: { required: true, type: 'email', sanitize: true },
      password: { required: true, minLength: 6 },
      confirmPassword: { required: true },
      role: { required: true, custom: (value) => Validators.isValidRole(value) },
      'profile.name': { required: true, minLength: 2, maxLength: 50, sanitize: true },
      'profile.phone': { required: true, type: 'phone' }
    };

    // Add role-specific validation
    if (role === 'student') {
      validationRules['profile.education'] = { required: true, minLength: 2, sanitize: true };
    } else if (role === 'owner') {
      validationRules['profile.companyName'] = { required: true, minLength: 2, sanitize: true };
      validationRules['profile.businessType'] = { required: true, minLength: 2, sanitize: true };
    }

    // Validate input
    const validation = Validators.validateAndClean(req.body, validationRules);
    
    if (!validation.isValid) {
      return ApiResponse.validationError(res, validation.errors);
    }

    // Check if passwords match
    if (password !== confirmPassword) {
      return ApiResponse.badRequest(res, 'Passwords do not match');
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return ApiResponse.conflict(res, 'User already exists with this email');
    }

    // Create user
    const userData = {
      email: email.toLowerCase(),
      password,
      role,
      profile: {
        name: profile.name,
        phone: profile.phone,
        ...(role === 'student' && {
          education: profile.education,
          skills: profile.skills || []
        }),
        ...(role === 'owner' && {
          companyName: profile.companyName,
          businessType: profile.businessType,
          companyDescription: profile.companyDescription || '',
          website: profile.website || ''
        })
      }
    };

    const user = new User(userData);
    await user.save();

    // Generate tokens
    const token = generateToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    // Return user data without password
    const userResponse = user.getPublicProfile();

    ApiResponse.created(res, {
      token,
      refreshToken,
      user: userResponse
    }, 'User registered successfully');

  } catch (error) {
    console.error('Registration error:', error);
    
    if (error.code === 11000) {
      return ApiResponse.conflict(res, 'Email already exists');
    }
    
    ApiResponse.serverError(res, 'Registration failed');
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    const validationRules = {
      email: { required: true, type: 'email' },
      password: { required: true }
    };

    const validation = Validators.validateAndClean(req.body, validationRules);
    
    if (!validation.isValid) {
      return ApiResponse.validationError(res, validation.errors);
    }

    // Find user by email (include password for comparison)
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    
    if (!user) {
      return ApiResponse.unauthorized(res, 'Invalid email or password');
    }

    // Check if account is locked
    if (user.isLocked) {
      return ApiResponse.unauthorized(res, 'Account is temporarily locked due to too many failed login attempts. Please try again later.');
    }

    // Check if account is active
    if (!user.isActive) {
      return ApiResponse.unauthorized(res, 'Account is deactivated. Please contact support.');
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);
    
    if (!isPasswordValid) {
      // Increment login attempts
      await user.incLoginAttempts();
      return ApiResponse.unauthorized(res, 'Invalid email or password');
    }

    // Reset login attempts on successful login
    await user.resetLoginAttempts();

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate tokens
    const token = generateToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    // Return user data without password
    const userResponse = user.getPublicProfile();

    ApiResponse.success(res, {
      token,
      refreshToken,
      user: userResponse
    }, 'Login successful');

  } catch (error) {
    console.error('Login error:', error);
    ApiResponse.serverError(res, 'Login failed');
  }
};

// @desc    Refresh token
// @route   POST /api/auth/refresh-token
// @access  Public
const refreshToken = async (req, res) => {
  try {
    const { refreshToken: token } = req.body;

    if (!token) {
      return ApiResponse.badRequest(res, 'Refresh token is required');
    }

    // Verify refresh token
    const decoded = verifyRefreshToken(token);
    
    // Get user
    const user = await User.findById(decoded.userId);
    
    if (!user || !user.isActive) {
      return ApiResponse.unauthorized(res, 'Invalid refresh token');
    }

    // Generate new tokens
    const newToken = generateToken(user._id);
    const newRefreshToken = generateRefreshToken(user._id);

    ApiResponse.success(res, {
      token: newToken,
      refreshToken: newRefreshToken
    }, 'Token refreshed successfully');

  } catch (error) {
    console.error('Refresh token error:', error);
    ApiResponse.unauthorized(res, 'Invalid refresh token');
  }
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
const logout = async (req, res) => {
  try {
    // In a more complete implementation, you would blacklist the token
    // For now, we'll just return a success message
    ApiResponse.success(res, null, 'Logout successful');
  } catch (error) {
    console.error('Logout error:', error);
    ApiResponse.serverError(res, 'Logout failed');
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    const user = req.user.getPublicProfile();
    ApiResponse.success(res, { user }, 'User data retrieved successfully');
  } catch (error) {
    console.error('Get user error:', error);
    ApiResponse.serverError(res, 'Failed to get user data');
  }
};

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!Validators.isValidEmail(email)) {
      return ApiResponse.badRequest(res, 'Please provide a valid email');
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    
    if (!user) {
      // Don't reveal if email exists or not for security
      return ApiResponse.success(res, null, 'If an account with that email exists, a password reset link has been sent');
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    
    // Hash and set reset token
    user.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.passwordResetExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
    
    await user.save();

    // In a real application, you would send an email here
    // For now, we'll return the token (DO NOT do this in production)
    console.log('Password reset token:', resetToken);

    ApiResponse.success(res, null, 'Password reset instructions sent to email');

  } catch (error) {
    console.error('Forgot password error:', error);
    ApiResponse.serverError(res, 'Failed to process password reset request');
  }
};

// @desc    Reset password
// @route   POST /api/auth/reset-password/:token
// @access  Public
const resetPassword = async (req, res) => {
  try {
    const { password, confirmPassword } = req.body;
    const { token } = req.params;

    if (!password || !confirmPassword) {
      return ApiResponse.badRequest(res, 'Password and confirm password are required');
    }

    if (password !== confirmPassword) {
      return ApiResponse.badRequest(res, 'Passwords do not match');
    }

    if (!Validators.isValidPassword(password)) {
      return ApiResponse.badRequest(res, 'Password must be at least 6 characters and contain both letters and numbers');
    }

    // Hash the token
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    // Find user with valid reset token
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() }
    });

    if (!user) {
      return ApiResponse.badRequest(res, 'Invalid or expired reset token');
    }

    // Set new password
    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    
    await user.save();

    // Generate new tokens
    const authToken = generateToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    ApiResponse.success(res, {
      token: authToken,
      refreshToken,
      user: user.getPublicProfile()
    }, 'Password reset successful');

  } catch (error) {
    console.error('Reset password error:', error);
    ApiResponse.serverError(res, 'Failed to reset password');
  }
};

module.exports = {
  register,
  login,
  refreshToken,
  logout,
  getMe,
  forgotPassword,
  resetPassword
};
