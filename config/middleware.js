const express = require('express');
const cors = require('cors');
const { authenticateToken } = require('../middleware/auth');

const configureMiddleware = (app) => {
  // CORS configuration
  const corsOptions = {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
    optionsSuccessStatus: 200,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
  };
  
  // Basic middleware
  app.use(cors(corsOptions));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Protected route prefixes that always require authentication
  const protectedPrefixes = [
    '/api/owner',
    '/api/profile',
    '/api/messages',
    '/api/notifications'
  ];

  // Apply authentication middleware to protected routes
  app.use(protectedPrefixes, authenticateToken);

  // Global error handler
  app.use((err, req, res, next) => {
    console.error(err.stack);
    
    if (err.name === 'ValidationError') {
      return res.status(400).json({
        error: 'Validation Error',
        details: err.message
      });
    }

    if (err.name === 'UnauthorizedError') {
      return res.status(401).json({
        error: 'Unauthorized',
        message: err.message
      });
    }

    res.status(500).json({
      error: 'Internal Server Error',
      message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
    });
  });
};

module.exports = configureMiddleware;
