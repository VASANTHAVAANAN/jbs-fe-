const express = require('express');
const router = express.Router();
const Product = require('../models/product');
const ApiResponse = require('../utils/response');
const { authenticateToken } = require('../middleware/auth');
const { body, query, validationResult } = require('express-validator');

// Get all products with filters
router.get('/', [
  query('category').optional().trim(),
  query('minPrice').optional().isNumeric(),
  query('maxPrice').optional().isNumeric(),
  query('search').optional().trim()
], async (req, res) => {
  try {
    const { category, minPrice, maxPrice, search } = req.query;
    
    let query = { status: 'active' };
    
    if (category) query.category = category;
    if (minPrice) query.price = { $gte: minPrice };
    if (maxPrice) query.price = { ...query.price, $lte: maxPrice };
    if (search) query.name = { $regex: search, $options: 'i' };

    const products = await Product.find(query).sort({ createdAt: -1 });
    return ApiResponse.success(res, products);
  } catch (error) {
    console.error('Error fetching products:', error);
    return ApiResponse.serverError(res, 'Error fetching products');
  }
});

// Get single product
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return ApiResponse.notFound(res, 'Product not found');
    }
    return ApiResponse.success(res, product);
  } catch (error) {
    console.error('Error fetching product:', error);
    return ApiResponse.serverError(res, 'Error fetching product');
  }
});

// Create product
router.post(
  '/',
  authenticateToken,
  [
    body('name').notEmpty().withMessage('Name is required'),
    body('price').isNumeric().withMessage('Price must be a number'),
    body('stock').isInt({ min: 0 }).withMessage('Stock must be a non-negative integer')
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.badRequest(res, 'Validation error', errors.array());
    }
    try {
      const { name, price, stock, category, description } = req.body;
      const product = await Product.create({
        name,
        price,
        stock,
        category,
        description,
        sellerId: req.user._id,
        status: 'active',
        createdAt: new Date()
      });
      return ApiResponse.success(res, product, 'Product created');
    } catch (error) {
      console.error('Error creating product:', error);
      return ApiResponse.serverError(res, 'Error creating product');
    }
  }
);

// Search products
router.get('/search', [
  query('q').trim().notEmpty().withMessage('Search query is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.badRequest(res, 'Validation error', errors.array());
    }

    const { q } = req.query;
    const products = await Product.find({
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } }
      ],
      status: 'active'
    }).sort({ createdAt: -1 });

    return ApiResponse.success(res, products);
  } catch (error) {
    console.error('Error searching products:', error);
    return ApiResponse.serverError(res, 'Error searching products');
  }
});

// Get products by seller
router.get('/seller/:sellerId', async (req, res) => {
  try {
    const products = await Product.find({ 
      sellerId: req.params.sellerId,
      status: 'active'
    });
    return ApiResponse.success(res, products);
  } catch (error) {
    console.error('Error fetching seller products:', error);
    return ApiResponse.serverError(res, 'Error fetching seller products');
  }
});

// Health check for product system
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Product management system is healthy',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
