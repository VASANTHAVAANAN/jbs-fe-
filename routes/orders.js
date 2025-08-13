const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const { authorize, isAdmin } = require('../middleware/roleAuth');
const {
  getAllOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  cancelOrder,
  addOrderReview,
  getOrderStats,
  getOrdersBySeller
} = require('../controllers/orderController');

// @route   GET /api/orders/stats
// @desc    Get order statistics
// @access  Private (Admin only)
router.get('/stats', authMiddleware, isAdmin, getOrderStats);

// @route   GET /api/orders/seller/:sellerId
// @desc    Get orders by seller
// @access  Private (Seller can see own, Admin can see all)
router.get('/seller/:sellerId', authMiddleware, getOrdersBySeller);

// @route   GET /api/orders
// @desc    Get all orders with filters
// @access  Private
router.get('/', authMiddleware, getAllOrders);

// @route   GET /api/orders/:id
// @desc    Get single order
// @access  Private
router.get('/:id', authMiddleware, getOrderById);

// @route   POST /api/orders
// @desc    Create new order
// @access  Private (Students only)
router.post('/', authMiddleware, authorize('student', 'admin'), createOrder);

// @route   PUT /api/orders/:id/status
// @desc    Update order status
// @access  Private (Seller or Admin)
router.put('/:id/status', authMiddleware, authorize('owner', 'admin'), updateOrderStatus);

// @route   PUT /api/orders/:id/cancel
// @desc    Cancel order
// @access  Private (Buyer, Seller, or Admin)
router.put('/:id/cancel', authMiddleware, cancelOrder);

// @route   PUT /api/orders/:id/review
// @desc    Add order rating and review
// @access  Private (Buyer only)
router.put('/:id/review', authMiddleware, authorize('student', 'admin'), addOrderReview);

module.exports = router;
