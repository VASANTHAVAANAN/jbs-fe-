const validator = require('validator');
const mongoose = require('mongoose');

class Validators {
  // Email validation
  static isValidEmail(email) {
    return validator.isEmail(email);
  }

  // Phone validation (international format)
  static isValidPhone(phone) {
    // Basic phone validation - adjust based on your requirements
    // Accepts formats: +1234567890, 1234567890, +91-9876543210, etc.
    return /^[\+]?[1-9][\d\-\s\(\)]{7,15}$/.test(phone);
  }

  // Password validation
  static isValidPassword(password) {
    // At least 6 characters, contains letter and number
    return password.length >= 6 && /(?=.*[a-zA-Z])(?=.*\d)/.test(password);
  }

  // Strong password validation
  static isStrongPassword(password) {
    // At least 8 characters, contains uppercase, lowercase, number, and special character
    return password.length >= 8 && 
           /(?=.*[a-z])/.test(password) &&
           /(?=.*[A-Z])/.test(password) &&
           /(?=.*\d)/.test(password) &&
           /(?=.*[@$!%*?&])/.test(password);
  }

  // String sanitization
  static sanitizeString(str) {
    if (typeof str !== 'string') return str;
    return validator.escape(str.trim());
  }

  // MongoDB ObjectId validation
  static isValidObjectId(id) {
    return mongoose.Types.ObjectId.isValid(id);
  }

  // URL validation
  static isValidUrl(url) {
    return validator.isURL(url, {
      protocols: ['http', 'https'],
      require_protocol: true
    });
  }

  // Date validation
  static isValidDate(date) {
    return validator.isDate(date) && !isNaN(Date.parse(date));
  }

  // Future date validation
  static isFutureDate(date) {
    const inputDate = new Date(date);
    const now = new Date();
    return inputDate > now;
  }

  // Number validation
  static isValidNumber(value, min = null, max = null) {
    const num = Number(value);
    if (isNaN(num)) return false;
    if (min !== null && num < min) return false;
    if (max !== null && num > max) return false;
    return true;
  }

  // Alphanumeric validation
  static isAlphanumeric(str) {
    return validator.isAlphanumeric(str);
  }

  // Length validation
  static isValidLength(str, min = 0, max = Infinity) {
    if (typeof str !== 'string') return false;
    return str.length >= min && str.length <= max;
  }

  // Required field validation
  static isRequired(value) {
    if (value === null || value === undefined) return false;
    if (typeof value === 'string') return value.trim().length > 0;
    if (Array.isArray(value)) return value.length > 0;
    return true;
  }

  // Role validation
  static isValidRole(role) {
    const validRoles = ['student', 'owner', 'admin'];
    return validRoles.includes(role);
  }

  // Internship type validation
  static isValidInternshipType(type) {
    const validTypes = ['Remote', 'On-site', 'Hybrid'];
    return validTypes.includes(type);
  }

  // Status validation
  static isValidStatus(status, validStatuses) {
    return validStatuses.includes(status);
  }

  // File type validation
  static isValidFileType(filename, allowedTypes) {
    const ext = filename.split('.').pop().toLowerCase();
    return allowedTypes.includes(ext);
  }

  // File size validation (in bytes)
  static isValidFileSize(size, maxSize) {
    return size <= maxSize;
  }

  // Clean and validate input object
  static validateAndClean(data, rules) {
    const errors = [];
    const cleaned = {};

    for (const [field, rule] of Object.entries(rules)) {
      const value = data[field];

      // Check if required
      if (rule.required && !this.isRequired(value)) {
        errors.push(`${field} is required`);
        continue;
      }

      // Skip validation if field is optional and empty
      if (!rule.required && !this.isRequired(value)) {
        continue;
      }

      // Type validation
      if (rule.type) {
        switch (rule.type) {
          case 'email':
            if (!this.isValidEmail(value)) {
              errors.push(`${field} must be a valid email`);
              continue;
            }
            break;
          case 'phone':
            if (!this.isValidPhone(value)) {
              errors.push(`${field} must be a valid phone number`);
              continue;
            }
            break;
          case 'url':
            if (!this.isValidUrl(value)) {
              errors.push(`${field} must be a valid URL`);
              continue;
            }
            break;
          case 'objectId':
            if (!this.isValidObjectId(value)) {
              errors.push(`${field} must be a valid ID`);
              continue;
            }
            break;
          case 'number':
            if (!this.isValidNumber(value, rule.min, rule.max)) {
              errors.push(`${field} must be a valid number${rule.min ? ` (min: ${rule.min})` : ''}${rule.max ? ` (max: ${rule.max})` : ''}`);
              continue;
            }
            break;
          case 'date':
            if (!this.isValidDate(value)) {
              errors.push(`${field} must be a valid date`);
              continue;
            }
            break;
          case 'futureDate':
            if (!this.isFutureDate(value)) {
              errors.push(`${field} must be a future date`);
              continue;
            }
            break;
        }
      }

      // Length validation
      if (rule.minLength || rule.maxLength) {
        if (!this.isValidLength(value, rule.minLength, rule.maxLength)) {
          errors.push(`${field} must be between ${rule.minLength || 0} and ${rule.maxLength || 'unlimited'} characters`);
          continue;
        }
      }

      // Custom validation
      if (rule.custom && !rule.custom(value)) {
        errors.push(rule.customError || `${field} is invalid`);
        continue;
      }

      // Clean the value
      if (typeof value === 'string') {
        cleaned[field] = rule.sanitize ? this.sanitizeString(value) : value.trim();
      } else {
        cleaned[field] = value;
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      data: cleaned
    };
  }
}

module.exports = Validators;
