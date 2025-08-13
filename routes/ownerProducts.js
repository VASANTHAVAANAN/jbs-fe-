const express = require('express');
const router = express.Router();
const Product = require('../models/product');
const ApiResponse = require('../utils/response');
const { body, validationResult } = require('express-validator');

// Input validation middleware
const validateProduct = [
  body('name').trim().notEmpty().withMessage('Product name is required'),
  body('price').isNumeric().withMessage('Price must be a number'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return ApiResponse.badRequest(res, 'Validation error', errors.array());
    }
    next();
  }
];

// Get all products for owner
router.get('/', async (req, res) => {
  try {
    const products = await Product.find({ sellerId: req.user.id });
    return ApiResponse.success(res, products);
  } catch (error) {
    console.error('Error fetching products:', error);
    return ApiResponse.serverError(res, 'Error fetching products');
  }
});

// Add new product
router.post('/', validateProduct, async (req, res) => {
  try {
    const newProduct = new Product({ ...req.body, sellerId: req.user.id });
    await newProduct.save();
    return ApiResponse.created(res, newProduct, 'Product created successfully');
  } catch (error) {
    console.error('Error creating product:', error);
    return ApiResponse.serverError(res, 'Error creating product');
  }
});

// Edit/update product
router.put('/:id', validateProduct, async (req, res) => {
  try {
    const updatedProduct = await Product.findOneAndUpdate(
      { _id: req.params.id, sellerId: req.user.id },
      req.body,
      { new: true }
    );
    
    if (!updatedProduct) {
      return ApiResponse.notFound(res, 'Product not found');
    }
    
    return ApiResponse.success(res, updatedProduct, 'Product updated successfully');
  } catch (error) {
    console.error('Error updating product:', error);
    return ApiResponse.serverError(res, 'Error updating product');
  }
});

// Delete product
router.delete('/:id', async (req, res) => {
  try {
    const deletedProduct = await Product.findOneAndDelete({ 
      _id: req.params.id, 
      sellerId: req.user.id 
    });

    if (!deletedProduct) {
      return ApiResponse.notFound(res, 'Product not found');
    }

    return ApiResponse.success(res, null, 'Product deleted successfully');
  } catch (error) {
    console.error('Error deleting product:', error);
    return ApiResponse.serverError(res, 'Error deleting product');
  }
});

module.exports = router;
