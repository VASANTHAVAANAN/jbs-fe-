const Product = require('../models/product');
const User = require('../models/User');
const ApiResponse = require('../utils/response');
const Validators = require('../utils/validators');
const DatabaseUtils = require('../utils/database');

// @desc    Get all products with search and filters
// @route   GET /api/products
// @access  Public
const getAllProducts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 12,
      search,
      category,
      minPrice,
      maxPrice,
      seller,
      condition,
      isB2B,
      inStock,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filters
    const filters = { status: 'active' };
    
    if (category && category !== 'all') {
      filters.category = new RegExp(category, 'i');
    }
    
    if (minPrice || maxPrice) {
      filters.price = {};
      if (minPrice) filters.price.$gte = parseFloat(minPrice);
      if (maxPrice) filters.price.$lte = parseFloat(maxPrice);
    }
    
    if (seller) {
      filters.seller = new RegExp(seller, 'i');
    }
    
    if (condition && condition !== 'all') {
      filters.condition = condition;
    }
    
    if (isB2B !== undefined) {
      filters.isB2B = isB2B === 'true';
    }
    
    if (inStock !== undefined) {
      filters.inStock = inStock === 'true';
    }

    // Build search query
    let searchQuery = {};
    if (search) {
      searchQuery = DatabaseUtils.buildSearchQuery(search, [
        'name',
        'brand',
        'features',
        'category'
      ]);
    }

    // Combine filters and search
    const query = { ...filters, ...searchQuery };

    // Pagination options
    const paginationOptions = DatabaseUtils.getPaginationOptions(page, limit);
    const sortOptions = DatabaseUtils.buildSortOptions(sortBy, sortOrder);

    // Get products with seller details
    const products = await Product.find(query)
      .populate('sellerId', 'name email phone businessName isVerified')
      .sort(sortOptions)
      .limit(paginationOptions.limit)
      .skip(paginationOptions.skip);

    // Get total count for pagination
    const total = await Product.countDocuments(query);

    const pagination = {
      page: paginationOptions.page,
      limit: paginationOptions.limit,
      total,
      pages: Math.ceil(total / paginationOptions.limit)
    };

    ApiResponse.paginated(res, products, pagination, 'Products retrieved successfully');

  } catch (error) {
    console.error('Get all products error:', error);
    ApiResponse.serverError(res, 'Failed to get products');
  }
};

// @desc    Get product by ID
// @route   GET /api/products/:id
// @access  Public
const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid product ID');
    }

    const product = await Product.findById(id)
      .populate('sellerId', 'name email phone businessName isVerified businessType website');

    if (!product) {
      return ApiResponse.notFound(res, 'Product not found');
    }

    // Increment view count
    await Product.findByIdAndUpdate(id, { $inc: { views: 1 } });

    ApiResponse.success(res, { product }, 'Product retrieved successfully');

  } catch (error) {
    console.error('Get product by ID error:', error);
    ApiResponse.serverError(res, 'Failed to get product');
  }
};

// @desc    Create new product
// @route   POST /api/products
// @access  Private (Seller only)
const createProduct = async (req, res) => {
  try {
    const sellerId = req.user._id;

    // Validation rules
    const validationRules = {
      name: { required: true, minLength: 3, maxLength: 100, sanitize: true },
      price: { required: true, type: 'number', min: 0 },
      category: { required: true, minLength: 2, sanitize: true },
      brand: { required: false, minLength: 2, sanitize: true },
      condition: { required: true, custom: (value) => ['new', 'used', 'refurbished'].includes(value) },
      stock: { required: true, type: 'number', min: 0 },
      features: { required: false },
      originalPrice: { required: false, type: 'number', min: 0 },
      isB2B: { required: false, type: 'boolean' },
      quantityPricing: { required: false }
    };

    // Validate input
    const validation = Validators.validateAndClean(req.body, validationRules);
    
    if (!validation.isValid) {
      return ApiResponse.validationError(res, validation.errors);
    }

    // Get seller information
    const seller = await User.findById(sellerId);
    if (!seller) {
      return ApiResponse.notFound(res, 'Seller not found');
    }

    const productData = {
      ...validation.data,
      sellerId,
      seller: seller.businessName || seller.name,
      inStock: validation.data.stock > 0,
      status: 'active',
      views: 0,
      sold: 0,
      rating: 0,
      reviews: 0
    };

    const product = new Product(productData);
    await product.save();

    // Populate seller details for response
    await product.populate('sellerId', 'name email businessName isVerified');

    ApiResponse.created(res, { product }, 'Product created successfully');

  } catch (error) {
    console.error('Create product error:', error);
    ApiResponse.serverError(res, 'Failed to create product');
  }
};

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Private (Seller only - own products)
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const sellerId = req.user._id;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid product ID');
    }

    // Find product and check ownership
    const existingProduct = await Product.findById(id);
    
    if (!existingProduct) {
      return ApiResponse.notFound(res, 'Product not found');
    }

    if (existingProduct.sellerId.toString() !== sellerId.toString() && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only update your own products');
    }

    // Validation rules (all optional for updates)
    const validationRules = {
      name: { required: false, minLength: 3, maxLength: 100, sanitize: true },
      price: { required: false, type: 'number', min: 0 },
      category: { required: false, minLength: 2, sanitize: true },
      brand: { required: false, minLength: 2, sanitize: true },
      condition: { required: false, custom: (value) => ['new', 'used', 'refurbished'].includes(value) },
      stock: { required: false, type: 'number', min: 0 },
      features: { required: false },
      originalPrice: { required: false, type: 'number', min: 0 },
      isB2B: { required: false, type: 'boolean' },
      status: { required: false, custom: (value) => ['active', 'inactive', 'out_of_stock'].includes(value) }
    };

    // Validate input
    const validation = Validators.validateAndClean(req.body, validationRules);
    
    if (!validation.isValid) {
      return ApiResponse.validationError(res, validation.errors);
    }

    // Update inStock status based on stock
    if (validation.data.stock !== undefined) {
      validation.data.inStock = validation.data.stock > 0;
      if (validation.data.stock === 0) {
        validation.data.status = 'out_of_stock';
      }
    }

    // Update product
    const updatedProduct = await Product.findByIdAndUpdate(
      id,
      { $set: validation.data },
      { new: true, runValidators: true }
    ).populate('sellerId', 'name email businessName isVerified');

    ApiResponse.success(res, { product: updatedProduct }, 'Product updated successfully');

  } catch (error) {
    console.error('Update product error:', error);
    ApiResponse.serverError(res, 'Failed to update product');
  }
};

// @desc    Delete product
// @route   DELETE /api/products/:id
// @access  Private (Seller only - own products)
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const sellerId = req.user._id;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid product ID');
    }

    // Find product and check ownership
    const product = await Product.findById(id);
    
    if (!product) {
      return ApiResponse.notFound(res, 'Product not found');
    }

    if (product.sellerId.toString() !== sellerId.toString() && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only delete your own products');
    }

    await Product.findByIdAndDelete(id);

    ApiResponse.success(res, null, 'Product deleted successfully');

  } catch (error) {
    console.error('Delete product error:', error);
    ApiResponse.serverError(res, 'Failed to delete product');
  }
};

// @desc    Get products by seller
// @route   GET /api/products/seller/:sellerId
// @access  Private (Seller can see own, Admin can see all)
const getProductsBySeller = async (req, res) => {
  try {
    const { sellerId } = req.params;
    const {
      page = 1,
      limit = 10,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    if (!Validators.isValidObjectId(sellerId)) {
      return ApiResponse.badRequest(res, 'Invalid seller ID');
    }

    // Check authorization
    if (req.user._id.toString() !== sellerId && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only view your own products');
    }

    // Build filters
    const filters = { sellerId };
    if (status) {
      filters.status = status;
    }

    // Pagination options
    const paginationOptions = DatabaseUtils.getPaginationOptions(page, limit);
    const sortOptions = DatabaseUtils.buildSortOptions(sortBy, sortOrder);

    // Get products
    const products = await Product.find(filters)
      .populate('sellerId', 'name businessName')
      .sort(sortOptions)
      .limit(paginationOptions.limit)
      .skip(paginationOptions.skip);

    // Get total count for pagination
    const total = await Product.countDocuments(filters);

    const pagination = {
      page: paginationOptions.page,
      limit: paginationOptions.limit,
      total,
      pages: Math.ceil(total / paginationOptions.limit)
    };

    ApiResponse.paginated(res, products, pagination, 'Seller products retrieved successfully');

  } catch (error) {
    console.error('Get products by seller error:', error);
    ApiResponse.serverError(res, 'Failed to get seller products');
  }
};

// @desc    Update product status
// @route   PUT /api/products/:id/status
// @access  Private (Seller only - own products)
const updateProductStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const sellerId = req.user._id;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid product ID');
    }

    if (!['active', 'inactive', 'out_of_stock'].includes(status)) {
      return ApiResponse.badRequest(res, 'Invalid status. Must be active, inactive, or out_of_stock');
    }

    // Find product and check ownership
    const product = await Product.findById(id);
    
    if (!product) {
      return ApiResponse.notFound(res, 'Product not found');
    }

    if (product.sellerId.toString() !== sellerId.toString() && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only update your own products');
    }

    product.status = status;
    await product.save();

    await product.populate('sellerId', 'name businessName isVerified');

    ApiResponse.success(res, { product }, 'Product status updated successfully');

  } catch (error) {
    console.error('Update product status error:', error);
    ApiResponse.serverError(res, 'Failed to update product status');
  }
};

// @desc    Get product statistics
// @route   GET /api/products/stats
// @access  Private (Admin only)
const getProductStats = async (req, res) => {
  try {
    const totalProducts = await Product.countDocuments();
    const activeProducts = await Product.countDocuments({ status: 'active' });
    const inactiveProducts = await Product.countDocuments({ status: 'inactive' });
    const outOfStockProducts = await Product.countDocuments({ status: 'out_of_stock' });
    
    const categoryStats = await Product.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    const sellerStats = await Product.aggregate([
      { $group: { _id: '$sellerId', count: { $sum: 1 }, totalViews: { $sum: '$views' } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    const recentProducts = await Product.countDocuments({
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    });

    const stats = {
      total: totalProducts,
      active: activeProducts,
      inactive: inactiveProducts,
      outOfStock: outOfStockProducts,
      recentProducts,
      topCategories: categoryStats,
      topSellers: sellerStats
    };

    ApiResponse.success(res, stats, 'Product statistics retrieved successfully');

  } catch (error) {
    console.error('Get product stats error:', error);
    ApiResponse.serverError(res, 'Failed to get product statistics');
  }
};

// @desc    Search products (advanced)
// @route   GET /api/products/search
// @access  Public
const searchProducts = async (req, res) => {
  try {
    const {
      q: searchQuery,
      category,
      minPrice,
      maxPrice,
      condition,
      isB2B,
      page = 1,
      limit = 12,
      sortBy = 'relevance'
    } = req.query;

    if (!searchQuery) {
      return ApiResponse.badRequest(res, 'Search query is required');
    }

    // Build search pipeline
    const pipeline = [];

    // Text search stage
    pipeline.push({
      $match: {
        $and: [
          { status: 'active' },
          {
            $or: [
              { name: { $regex: searchQuery, $options: 'i' } },
              { brand: { $regex: searchQuery, $options: 'i' } },
              { category: { $regex: searchQuery, $options: 'i' } },
              { features: { $elemMatch: { $regex: searchQuery, $options: 'i' } } }
            ]
          }
        ]
      }
    });

    // Add filters
    const matchFilters = {};
    if (category) matchFilters.category = new RegExp(category, 'i');
    if (condition) matchFilters.condition = condition;
    if (isB2B !== undefined) matchFilters.isB2B = isB2B === 'true';
    if (minPrice || maxPrice) {
      matchFilters.price = {};
      if (minPrice) matchFilters.price.$gte = parseFloat(minPrice);
      if (maxPrice) matchFilters.price.$lte = parseFloat(maxPrice);
    }

    if (Object.keys(matchFilters).length > 0) {
      pipeline.push({ $match: matchFilters });
    }

    // Add sorting
    if (sortBy === 'relevance') {
      pipeline.push({ $sort: { views: -1, sold: -1, rating: -1 } });
    } else if (sortBy === 'price_low') {
      pipeline.push({ $sort: { price: 1 } });
    } else if (sortBy === 'price_high') {
      pipeline.push({ $sort: { price: -1 } });
    } else if (sortBy === 'newest') {
      pipeline.push({ $sort: { createdAt: -1 } });
    } else {
      pipeline.push({ $sort: { [sortBy]: -1 } });
    }

    // Add pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    pipeline.push({ $skip: skip });
    pipeline.push({ $limit: parseInt(limit) });

    // Populate seller
    pipeline.push({
      $lookup: {
        from: 'users',
        localField: 'sellerId',
        foreignField: '_id',
        as: 'seller',
        pipeline: [{ $project: { name: 1, businessName: 1, isVerified: 1 } }]
      }
    });

    const products = await Product.aggregate(pipeline);

    // Get total count for pagination
    const countPipeline = pipeline.slice(0, -3); // Remove skip, limit, and lookup
    const totalResult = await Product.aggregate([
      ...countPipeline,
      { $count: 'total' }
    ]);
    const total = totalResult[0]?.total || 0;

    const pagination = {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit))
    };

    ApiResponse.paginated(res, products, pagination, `Found ${total} products for "${searchQuery}"`);

  } catch (error) {
    console.error('Search products error:', error);
    ApiResponse.serverError(res, 'Failed to search products');
  }
};

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductsBySeller,
  updateProductStatus,
  getProductStats,
  searchProducts
};
