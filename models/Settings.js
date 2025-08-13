const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  theme: {
    type: String,
    enum: ['light', 'dark', 'system'],
    default: 'system'
  },
  language: {
    type: String,
    enum: ['en', 'es', 'fr'],
    default: 'en'
  },
  notifications: {
    type: Boolean,
    default: true
  },
  emailNotifications: {
    type: Boolean,
    default: true
  },
  jobAlerts: {
    enabled: { type: Boolean, default: true },
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'never'],
      default: 'daily'
    },
    keywords: [String],
    locations: [String],
    salary: {
      min: Number,
      max: Number
    }
  },
  privacy: {
    profileVisibility: {
      type: String,
      enum: ['public', 'private', 'connections'],
      default: 'public'
    },
    showEmail: { type: Boolean, default: false },
    showPhone: { type: Boolean, default: false }
  },
  communications: {
    marketingEmails: { type: Boolean, default: true },
    productUpdates: { type: Boolean, default: true },
    jobRecommendations: { type: Boolean, default: true }
  }
}, {
  timestamps: true
});

settingsSchema.index({ userId: 1 });

module.exports = mongoose.model('Settings', settingsSchema);
