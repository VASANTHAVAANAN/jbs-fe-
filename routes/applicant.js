const mongoose = require('mongoose');

const applicantSchema = new mongoose.Schema({
  jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
  internshipId: { type: mongoose.Schema.Types.ObjectId, ref: 'Internship' },
  name: String,
  email: String,
  phone: String,
  education: String,
  skills: [String],
  experience: String,
  resume: String,
  status: { type: String, enum: ['applied', 'shortlisted', 'selected', 'rejected'], default: 'applied' },
  applicationDate: Date,
  profilePicture: String
}, { timestamps: true });

module.exports = mongoose.model('Applicant', applicantSchema);