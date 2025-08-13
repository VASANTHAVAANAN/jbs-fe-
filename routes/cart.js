const express = require('express');
const router = express.Router();
const Cart = require('../models/Cart');
const Product = require('./models/Product');
const { authenticateToken } = require('../middleware/auth');

// Get user's cart
router.get('/', authenticateToken, async (req, res) => {
  try {
    let cart = await Cart.findOne({ 
      userId: req.user.id,
      status: 'active'
    }).populate('items.productId');
    
    if (!cart) {
      cart = await Cart.create({
        userId: req.user.id,
        items: [],
        status: 'active'
      });
    }
    
    res.json(cart);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching cart', error });
  }
});

// Add item to cart
router.post('/items', authenticateToken, async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;

    // Validate product exists and is in stock
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    if (!product.inStock || product.stock < quantity) {
      return res.status(400).json({ message: 'Product out of stock' });
    }

    let cart = await Cart.findOne({ 
      userId: req.user.id,
      status: 'active'
    });

    if (!cart) {
      cart = new Cart({
        userId: req.user.id,
        items: [],
        status: 'active'
      });
    }

    // Check if product already in cart
    const itemIndex = cart.items.findIndex(
      item => item.productId.toString() === productId
    );

    if (itemIndex > -1) {
      cart.items[itemIndex].quantity += quantity;
    } else {
      cart.items.push({
        productId,
        quantity,
        price: product.price
      });
    }

    await cart.save();
    await cart.populate('items.productId');
    
    res.json(cart);
  } catch (error) {
    res.status(400).json({ message: 'Error adding item to cart', error });
  }
});

// Update cart item quantity
router.put('/items/:productId', authenticateToken, async (req, res) => {
  try {
    const { quantity } = req.body;
    const { productId } = req.params;

    if (quantity < 1) {
      return res.status(400).json({ message: 'Quantity must be at least 1' });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    if (!product.inStock || product.stock < quantity) {
      return res.status(400).json({ message: 'Product out of stock' });
    }

    const cart = await Cart.findOneAndUpdate(
      { 
        userId: req.user.id,
        status: 'active',
        'items.productId': productId
      },
      { 
        $set: { 
          'items.$.quantity': quantity,
          'items.$.price': product.price
        }
      },
      { new: true }
    ).populate('items.productId');

    if (!cart) {
      return res.status(404).json({ message: 'Cart item not found' });
    }

    res.json(cart);
  } catch (error) {
    res.status(400).json({ message: 'Error updating cart item', error });
  }
});

// Remove item from cart
router.delete('/items/:productId', authenticateToken, async (req, res) => {
  try {
    const cart = await Cart.findOneAndUpdate(
      { 
        userId: req.user.id,
        status: 'active'
      },
      { 
        $pull: { 
          items: { productId: req.params.productId }
        }
      },
      { new: true }
    ).populate('items.productId');

    if (!cart) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    res.json(cart);
  } catch (error) {
    res.status(400).json({ message: 'Error removing item from cart', error });
  }
});

// Clear cart
router.delete('/', authenticateToken, async (req, res) => {
  try {
    const cart = await Cart.findOneAndUpdate(
      { 
        userId: req.user.id,
        status: 'active'
      },
      { 
        items: [],
        totalAmount: 0
      },
      { new: true }
    );

    if (!cart) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    res.json(cart);
  } catch (error) {
    res.status(500).json({ message: 'Error clearing cart', error });
  }
});

module.exports = router;
