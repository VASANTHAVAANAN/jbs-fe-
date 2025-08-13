const express = require('express');
const router = express.Router();
const Order = require('../models/order');
const Job = require('../models/job');
const Application = require('../models/Application');
const Product = require('../models/product');
const { authenticateToken } = require('../middleware/auth');

// Get dashboard analytics overview
router.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const [
      totalProducts,
      totalOrders,
      totalJobs,
      totalApplicants,
      recentOrders,
      productStats
    ] = await Promise.all([
      Product.countDocuments({ sellerId: req.user.id }),
      Order.countDocuments({ 'product.sellerId': req.user.id }),
      Job.countDocuments({ ownerId: req.user.id }),
      Application.countDocuments({ jobOwnerId: req.user.id }),
      Order.find({ 'product.sellerId': req.user.id })
        .sort({ createdAt: -1 })
        .limit(5),
      Order.aggregate([
        { $match: { 'product.sellerId': req.user.id } },
        { $group: {
          _id: '$product._id',
          productName: { $first: '$product.name' },
          totalSales: { $sum: '$totalAmount' },
          quantitySold: { $sum: '$quantity' }
        }}
      ])
    ]);

    res.json({
      overview: {
        totalProducts,
        totalOrders,
        totalJobs,
        totalApplicants
      },
      recentOrders,
      productStats
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching analytics', error });
  }
});

// Get sales analytics
router.get('/sales', authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = {
      'product.sellerId': req.user.id,
      createdAt: {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      }
    };

    const salesData = await Order.aggregate([
      { $match: query },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        totalSales: { $sum: '$totalAmount' },
        ordersCount: { $sum: 1 }
      }},
      { $sort: { _id: 1 } }
    ]);

    res.json(salesData);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching sales analytics', error });
  }
});

// Get job analytics
router.get('/jobs', authenticateToken, async (req, res) => {
  try {
    const jobStats = await Job.aggregate([
      { $match: { ownerId: req.user.id } },
      { $group: {
        _id: '$status',
        count: { $sum: 1 }
      }}
    ]);

    const applicationStats = await Application.aggregate([
      { $match: { jobOwnerId: req.user.id } },
      { $group: {
        _id: '$status',
        count: { $sum: 1 }
      }}
    ]);

    res.json({
      jobStats,
      applicationStats
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching job analytics', error });
  }
});

// Get product analytics
router.get('/products', authenticateToken, async (req, res) => {
  try {
    const productAnalytics = await Order.aggregate([
      { $match: { 'product.sellerId': req.user.id } },
      { $group: {
        _id: '$product._id',
        productName: { $first: '$product.name' },
        totalRevenue: { $sum: '$totalAmount' },
        unitsSold: { $sum: '$quantity' },
        averageRating: { $avg: '$rating' }
      }},
      { $sort: { totalRevenue: -1 } }
    ]);

    res.json(productAnalytics);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching product analytics', error });
  }
});

module.exports = router;
