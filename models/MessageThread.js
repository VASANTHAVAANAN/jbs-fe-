const mongoose = require('mongoose');

const messageThreadSchema = new mongoose.Schema(
  {
    studentName: String,
    type: { type: String, enum: ['job', 'internship', 'support', 'general'], default: 'general' },
    subject: String,
    lastMessage: String,
    lastMessageAt: { type: Date, default: Date.now },
    unread: { type: Boolean, default: false },
    avatar: String,
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true }],
    blockedPairs: [
      {
        blocker: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        blocked: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now }
      }
    ]
  },
  { timestamps: true }
);

messageThreadSchema.index({ participants: 1 });
messageThreadSchema.index({ lastMessageAt: -1 });

module.exports = mongoose.model('MessageThread', messageThreadSchema);