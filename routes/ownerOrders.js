const express = require('express');
const router = express.Router();
const Order = require('../models/order');
const { authenticateToken } = require('../middleware/auth');

// Get all orders for owner
router.get('/', authenticateToken, async (req, res) => {
  try {
    const orders = await Order.find({ 'product.sellerId': req.user.id });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching orders', error });
  }
});

// View order details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    res.json(order);
  } catch (error) {
    res.status(404).json({ message: 'Order not found', error });
  }
});

// Update order status
router.put('/:id/status', authenticateToken, async (req, res) => {
  try {
    const { status } = req.body;
    const updatedOrder = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true });
    res.json(updatedOrder);
  } catch (error) {
    res.status(400).json({ message: 'Error updating order status', error });
  }
});

module.exports = router;
