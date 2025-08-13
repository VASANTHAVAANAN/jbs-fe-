const mongoose = require('mongoose');

const internshipSchema = new mongoose.Schema({
  title: { type: String, required: true },
  company: String,
  location: String,
  stipend: String,
  type: String,
  duration: String,
  description: String,
  status: { type: String, enum: ['active', 'closed', 'draft'], default: 'active' },
  posted: Date,
  views: Number,
  applicants: Number,
  image: String,
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('Internship', internshipSchema);