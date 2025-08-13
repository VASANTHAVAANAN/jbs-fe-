const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema(
  {
    filename: { type: String },
    url: { type: String },
    mimeType: { type: String },
    size: { type: Number }
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    threadId: { type: mongoose.Schema.Types.ObjectId, ref: 'MessageThread', index: true, required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, default: '' },
    attachments: { type: [attachmentSchema], default: [] },
    status: { type: String, enum: ['sent', 'delivered', 'read'], default: 'sent', index: true },
    deliveredAt: { type: Date },
    readAt: { type: Date },
    isOwner: { type: Boolean, default: false },
    timestamp: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

messageSchema.index({ threadId: 1, createdAt: -1 });
messageSchema.index({ message: 'text' });

module.exports = mongoose.model('Message', messageSchema);