const express = require('express');
const { body, validationResult } = require('express-validator');
const Product = require('./models/Product');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

function parsePriceRange(priceRange) {
  if (!priceRange || typeof priceRange !== 'string') return null;
  const parts = priceRange.split('-').map(p => p.trim());
  if (parts.length === 1) {
    const n = Number(parts[0]);
    return Number.isFinite(n) ? { $gte: n, $lte: n } : null;
  }
  const [a, b] = parts;
  const q = {};
  const min = a === '' ? undefined : Number(a);
  const max = b === '' ? undefined : Number(b);
  if (Number.isFinite(min)) q.$gte = min;
  if (Number.isFinite(max)) q.$lte = max;
  return Object.keys(q).length ? q : null;
}

// GET products for the logged-in seller (with optional pagination)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { search, category, priceRange, status, sortBy, page = 1, limit = 50 } = req.query;
    if (!req.user || !req.user._id) return res.status(401).json({ error: 'Unauthorized' });

    const filter = { sellerId: req.user._id };
    if (search) filter.name = { $regex: search, $options: 'i' };
    if (category) filter.category = category;
    if (status) filter.status = status;
    const priceQ = parsePriceRange(priceRange);
    if (priceQ) filter.price = priceQ;

    const sort =
      sortBy === 'price' ? { price: 1 } :
      sortBy === 'stock' ? { stock: 1 } :
      { createdAt: -1 };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const perPage = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

    const [products, total] = await Promise.all([
      Product.find(filter).sort(sort).skip((pageNum - 1) * perPage).limit(perPage),
      Product.countDocuments(filter)
    ]);

    res.json({ meta: { total, page: pageNum, limit: perPage }, data: products });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET products for buyers (public) with pagination
router.get('/buy', async (req, res) => {
  try {
    const { search, category, priceRange, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (search) filter.name = { $regex: search, $options: 'i' };
    if (category) filter.category = category;
    const priceQ = parsePriceRange(priceRange);
    if (priceQ) filter.price = priceQ;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const perPage = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

    const [products, total] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).skip((pageNum - 1) * perPage).limit(perPage),
      Product.countDocuments(filter)
    ]);

    res.json({ meta: { total, page: pageNum, limit: perPage }, data: products });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new product
router.post(
  '/',
  authMiddleware,
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('price').isFloat({ gt: 0 }).withMessage('Price must be a number > 0'),
    body('category').trim().notEmpty().withMessage('Category is required'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    try {
      if (!req.user || !req.user._id) return res.status(401).json({ error: 'Unauthorized' });
      const seller = await User.findById(req.user._id);
      const productData = {
        ...req.body,
        sellerId: req.user._id,
        seller: (seller && seller.name) || 'Unknown',
      };
      const product = new Product(productData);
      await product.save();
      res.status(201).json(product);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }
);

// Update a product (seller can only update their own product)
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    if (!req.user || !req.user._id) return res.status(401).json({ error: 'Unauthorized' });

    // prevent changing ownership fields
    const updates = { ...req.body };
    delete updates.sellerId;
    delete updates.seller;

    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, sellerId: req.user._id },
      updates,
      { new: true, runValidators: true }
    );
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete a product
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    if (!req.user || !req.user._id) return res.status(401).json({ error: 'Unauthorized' });
    const product = await Product.findOneAndDelete({ _id: req.params.id, sellerId: req.user._id });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json({ message: 'Product deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add product variations
router.post('/:id/variations', authMiddleware, async (req, res) => {
  try {
    if (!req.user || !req.user._id) return res.status(401).json({ error: 'Unauthorized' });
    const variation = req.body;
    if (!variation || Object.keys(variation).length === 0) return res.status(400).json({ error: 'Variation data required' });

    const product = await Product.findOne({ _id: req.params.id, sellerId: req.user._id });
    if (!product) return res.status(404).json({ error: 'Product not found' });

    product.variations = Array.isArray(product.variations) ? product.variations : [];
    product.variations.push(variation);

    await product.save();
    res.status(201).json(product.variations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
