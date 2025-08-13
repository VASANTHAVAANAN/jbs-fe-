const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone: String,
  city: String,
  bio: String,
  businessName: String,
  businessType: String,
  businessAddress: String,
  businessHours: String,
  businessDescription: String,
  gst: String,
  pan: String,
  website: String,
  linkedin: String,
  profilePicture: String,
  twoFactorEnabled: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);