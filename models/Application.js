const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema({
  internshipId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Internship',
    required: [true, 'Internship ID is required']
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Student ID is required']
  },
  studentName: {
    type: String,
    required: [true, 'Student name is required']
  },
  studentEmail: {
    type: String,
    required: [true, 'Student email is required'],
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  studentPhone: {
    type: String,
    required: [true, 'Student phone is required']
  },
  resumeUrl: {
    type: String,
    required: [true, 'Resume is required']
  },
  education: {
    type: String,
    required: [true, 'Education information is required']
  },
  skills: [{
    type: String,
    trim: true
  }],
  coverLetter: {
    type: String,
    maxlength: [1000, 'Cover letter cannot exceed 1000 characters']
  },
  status: {
    type: String,
    enum: ['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected', 'Withdrawn'],
    default: 'Applied'
  },
  appliedDate: {
    type: String,
    default: function() {
      return new Date().toISOString();
    }
  },
  statusHistory: [{
    status: {
      type: String,
      enum: ['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected', 'Withdrawn']
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    changedAt: {
      type: Date,
      default: Date.now
    },
    note: String
  }],
  interviewDetails: {
    scheduledDate: Date,
    scheduledTime: String,
    interviewType: {
      type: String,
      enum: ['Phone', 'Video', 'In-person', 'Technical'],
      default: 'Video'
    },
    meetingLink: String,
    location: String,
    interviewer: String,
    notes: String
  },
  feedback: {
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    comments: String,
    strengths: [String],
    improvements: [String]
  },
  messageHistory: [{
    id: String,
    senderId: String,
    senderName: String,
    senderType: {
      type: String,
      enum: ['owner', 'student']
    },
    message: String,
    timestamp: {
      type: Date,
      default: Date.now
    },
    isRead: {
      type: Boolean,
      default: false
    }
  }],
  additionalDocuments: [{
    name: String,
    url: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better performance
applicationSchema.index({ internshipId: 1 });
applicationSchema.index({ studentId: 1 });
applicationSchema.index({ status: 1 });
applicationSchema.index({ appliedDate: -1 });

// Compound index for unique application per student per internship
applicationSchema.index({ internshipId: 1, studentId: 1 }, { unique: true });

// Virtual for student details (populated)
applicationSchema.virtual('student', {
  ref: 'User',
  localField: 'studentId',
  foreignField: '_id',
  justOne: true
});

// Virtual for internship details (populated)
applicationSchema.virtual('internship', {
  ref: 'Internship',
  localField: 'internshipId',
  foreignField: '_id',
  justOne: true
});

// Virtual for days since application
applicationSchema.virtual('daysSinceApplication').get(function() {
  const now = new Date();
  const applied = new Date(this.appliedDate);
  const diffTime = now - applied;
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
});

// Middleware to add status history when status changes
applicationSchema.pre('save', function(next) {
  if (this.isModified('status') && this.status !== 'Applied') {
    this.statusHistory.push({
      status: this.status,
      changedAt: new Date(),
      changedBy: this._statusChangedBy || null,
      note: this._statusChangeNote || ''
    });
  }
  next();
});

// Method to update status with history tracking
applicationSchema.methods.updateStatus = function(newStatus, changedBy, note = '') {
  this._statusChangedBy = changedBy;
  this._statusChangeNote = note;
  this.status = newStatus;
  return this.save();
};

// Method to add message to application
applicationSchema.methods.addMessage = function(messageData) {
  const newMessage = {
    id: new Date().getTime().toString(),
    senderId: messageData.senderId,
    senderName: messageData.senderName,
    senderType: messageData.senderType,
    message: messageData.message,
    timestamp: new Date(),
    isRead: false
  };
  this.messageHistory.push(newMessage);
  return this.save();
};

// Static method to get applications by status
applicationSchema.statics.getByStatus = function(status, internshipId = null) {
  const query = { status };
  if (internshipId) query.internshipId = internshipId;
  
  return this.find(query)
    .populate('studentId', 'profile.name profile.email profile.phone profile.education profile.skills')
    .populate('internshipId', 'title companyId')
    .sort({ appliedDate: -1 });
};

// Static method to get applications by internship
applicationSchema.statics.getByInternship = function(internshipId) {
  return this.find({ internshipId })
    .populate('studentId', 'profile.name profile.email profile.phone profile.education profile.skills profile.avatar')
    .sort({ createdAt: -1 });
};

// Static method to get applications by student
applicationSchema.statics.getByStudent = function(studentId) {
  return this.find({ studentId })
    .populate('internshipId', 'title companyId description location stipend applicationDeadline status')
    .sort({ createdAt: -1 });
};

module.exports = mongoose.model('Application', applicationSchema);
