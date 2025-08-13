const express = require('express');
const connectDB = require('./config/database');
const configureMiddleware = require('./config/middleware');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();
console.log('Loaded MONGO_URI:', process.env.MONGO_URI);

// Initialize express
const app = express();

// Connect to MongoDB
connectDB();

// Configure middleware
configureMiddleware(app);

// Routes
app.use('/api/auth', require('./routes/auth'));

// Owner routes
app.use('/api/owner/products', require('./routes/ownerProducts'));
app.use('/api/owner/orders', require('./routes/ownerOrders'));
app.use('/api/owner/jobs', require('./routes/ownerJobs'));
app.use('/api/owner/applicants', require('./routes/ownerApplicants'));
app.use('/api/owner/analytics', require('./routes/ownerAnalytics'));
app.use('/api/owner/notifications', require('./routes/ownerNotifications'));

// Public routes
app.use('/api/products', require('./routes/products'));
app.use('/api/jobs', require('./routes/jobs'));
app.use('/api/internships', require('./routes/internships'));

// Protected routes
app.use('/api/profile', require('./routes/profile'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/settings', require('./routes/settings'));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
  console.log(`MongoDB: Connected`);
});
