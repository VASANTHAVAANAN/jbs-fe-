const Order = require('../models/order');
const Product = require('../models/product');
const User = require('../models/User');
const Notification = require('../models/Notification');
const ApiResponse = require('../utils/response');
const Validators = require('../utils/validators');
const DatabaseUtils = require('../utils/database');

// @desc    Get all orders with filters
// @route   GET /api/orders
// @access  Private
const getAllOrders = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 15,
      status,
      search,
      dateRange = 'all',
      sortBy = 'orderDate',
      sortOrder = 'desc',
      userId,
      sellerId
    } = req.query;

    // Build filters based on user role
    let filters = {};
    
    if (req.user.role === 'student') {
      // Students can only see their own orders
      filters.buyerId = req.user._id;
    } else if (req.user.role === 'owner') {
      // Owners can see orders for their products
      filters.sellerId = req.user._id;
    } else if (req.user.role === 'admin') {
      // Admins can see all orders with optional filters
      if (userId) filters.buyerId = userId;
      if (sellerId) filters.sellerId = sellerId;
    }

    // Status filter
    if (status && status !== 'all') {
      filters.status = status;
    }

    // Date range filter
    if (dateRange !== 'all') {
      const now = new Date();
      let startDate;
      
      switch (dateRange) {
        case '7days':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case '30days':
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        case '90days':
          startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
          break;
        default:
          startDate = null;
      }
      
      if (startDate) {
        filters.orderDate = { $gte: startDate };
      }
    }

    // Build search query
    let searchQuery = {};
    if (search) {
      searchQuery = {
        $or: [
          { 'product.name': { $regex: search, $options: 'i' } },
          { 'product.seller': { $regex: search, $options: 'i' } },
          { status: { $regex: search, $options: 'i' } }
        ]
      };
    }

    // Combine filters and search
    const query = { ...filters, ...searchQuery };

    // Pagination options
    const paginationOptions = DatabaseUtils.getPaginationOptions(page, limit);
    const sortOptions = DatabaseUtils.buildSortOptions(sortBy, sortOrder);

    // Get orders with buyer and seller details
    const orders = await Order.find(query)
      .populate('buyerId', 'name email phone')
      .populate('sellerId', 'name email businessName')
      .sort(sortOptions)
      .limit(paginationOptions.limit)
      .skip(paginationOptions.skip);

    // Get total count for pagination
    const total = await Order.countDocuments(query);

    const pagination = {
      page: paginationOptions.page,
      limit: paginationOptions.limit,
      total,
      pages: Math.ceil(total / paginationOptions.limit)
    };

    ApiResponse.paginated(res, orders, pagination, 'Orders retrieved successfully');

  } catch (error) {
    console.error('Get all orders error:', error);
    ApiResponse.serverError(res, 'Failed to get orders');
  }
};

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private
const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid order ID');
    }

    const order = await Order.findById(id)
      .populate('buyerId', 'name email phone city address')
      .populate('sellerId', 'name email businessName phone');

    if (!order) {
      return ApiResponse.notFound(res, 'Order not found');
    }

    // Check authorization
    const isBuyer = req.user._id.toString() === order.buyerId._id.toString();
    const isSeller = req.user._id.toString() === order.sellerId._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isBuyer && !isSeller && !isAdmin) {
      return ApiResponse.forbidden(res, 'You do not have permission to view this order');
    }

    ApiResponse.success(res, { order }, 'Order retrieved successfully');

  } catch (error) {
    console.error('Get order by ID error:', error);
    ApiResponse.serverError(res, 'Failed to get order');
  }
};

// @desc    Create new order
// @route   POST /api/orders
// @access  Private (Students only)
const createOrder = async (req, res) => {
  try {
    const buyerId = req.user._id;
    const { productId, quantity, shippingAddress } = req.body;

    // Validation rules
    const validationRules = {
      productId: { required: true, type: 'objectId' },
      quantity: { required: true, type: 'number', min: 1 },
      shippingAddress: { required: false, sanitize: true }
    };

    const validation = Validators.validateAndClean(req.body, validationRules);
    
    if (!validation.isValid) {
      return ApiResponse.validationError(res, validation.errors);
    }

    // Check if product exists and is available
    const product = await Product.findById(productId);
    
    if (!product) {
      return ApiResponse.notFound(res, 'Product not found');
    }

    if (product.status !== 'active') {
      return ApiResponse.badRequest(res, 'Product is not available for purchase');
    }

    if (!product.inStock || product.stock < quantity) {
      return ApiResponse.badRequest(res, 'Insufficient stock available');
    }

    // Calculate total amount
    const subtotal = product.price * quantity;
    const deliveryCharges = subtotal > 1000 ? 0 : 50; // Free delivery above ₹1000
    const totalAmount = subtotal + deliveryCharges;

    // Create order
    const orderData = {
      product: {
        id: product._id,
        name: product.name,
        image: product.image,
        price: product.price,
        originalPrice: product.originalPrice,
        seller: product.seller,
        sellerId: product.sellerId
      },
      quantity,
      totalAmount,
      orderDate: new Date(),
      status: 'pending',
      deliveryCharges,
      buyerId,
      sellerId: product.sellerId,
      tracking: [
        { step: 'Order Placed', status: 'completed', time: new Date() },
        { step: 'Confirmed', status: 'pending', time: null },
        { step: 'Shipped', status: 'pending', time: null },
        { step: 'Out for Delivery', status: 'pending', time: null },
        { step: 'Delivered', status: 'pending', time: null }
      ]
    };

    const order = new Order(orderData);
    await order.save();

    // Update product stock
    await Product.findByIdAndUpdate(productId, {
      $inc: { 
        stock: -quantity,
        sold: quantity 
      }
    });

    // Update product availability if out of stock
    const updatedProduct = await Product.findById(productId);
    if (updatedProduct.stock <= 0) {
      await Product.findByIdAndUpdate(productId, {
        inStock: false,
        status: 'out_of_stock'
      });
    }

    // Create notification for seller
    const notification = new Notification({
      userId: product.sellerId,
      message: `New order received for ${product.name} (Qty: ${quantity})`,
      time: new Date(),
      read: false
    });
    await notification.save();

    // Populate order details for response
    await order.populate('buyerId', 'name email phone');
    await order.populate('sellerId', 'name businessName');

    ApiResponse.created(res, { order }, 'Order created successfully');

  } catch (error) {
    console.error('Create order error:', error);
    ApiResponse.serverError(res, 'Failed to create order');
  }
};

// @desc    Update order status
// @route   PUT /api/orders/:id/status
// @access  Private (Seller or Admin)
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid order ID');
    }

    const validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
    
    if (!validStatuses.includes(status)) {
      return ApiResponse.badRequest(res, `Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    const order = await Order.findById(id);

    if (!order) {
      return ApiResponse.notFound(res, 'Order not found');
    }

    // Check authorization (seller or admin)
    if (order.sellerId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only update orders for your own products');
    }

    // Update order status
    order.status = status;

    // Update tracking based on status
    const trackingUpdates = {
      'confirmed': 'Confirmed',
      'processing': 'Processing',
      'shipped': 'Shipped',
      'delivered': 'Delivered'
    };

    if (trackingUpdates[status]) {
      const trackingStep = order.tracking.find(step => step.step === trackingUpdates[status]);
      if (trackingStep) {
        trackingStep.status = 'completed';
        trackingStep.time = new Date();
      }
    }

    await order.save();

    // Create notification for buyer
    const notification = new Notification({
      userId: order.buyerId,
      message: `Your order for ${order.product.name} has been ${status}${note ? '. Note: ' + note : ''}`,
      time: new Date(),
      read: false
    });
    await notification.save();

    await order.populate(['buyerId', 'sellerId'], 'name email businessName');

    ApiResponse.success(res, { order }, 'Order status updated successfully');

  } catch (error) {
    console.error('Update order status error:', error);
    ApiResponse.serverError(res, 'Failed to update order status');
  }
};

// @desc    Cancel order
// @route   PUT /api/orders/:id/cancel
// @access  Private (Buyer or Seller or Admin)
const cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid order ID');
    }

    const order = await Order.findById(id);

    if (!order) {
      return ApiResponse.notFound(res, 'Order not found');
    }

    // Check authorization
    const isBuyer = req.user._id.toString() === order.buyerId.toString();
    const isSeller = req.user._id.toString() === order.sellerId.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isBuyer && !isSeller && !isAdmin) {
      return ApiResponse.forbidden(res, 'You do not have permission to cancel this order');
    }

    // Check if order can be cancelled
    if (['shipped', 'delivered', 'cancelled'].includes(order.status)) {
      return ApiResponse.badRequest(res, 'This order cannot be cancelled');
    }

    // Cancel order
    order.status = 'cancelled';
    await order.save();

    // Restore product stock
    await Product.findByIdAndUpdate(order.product.id, {
      $inc: { 
        stock: order.quantity,
        sold: -order.quantity 
      },
      inStock: true,
      status: 'active'
    });

    // Create notifications
    const buyerNotification = new Notification({
      userId: order.buyerId,
      message: `Your order for ${order.product.name} has been cancelled${reason ? '. Reason: ' + reason : ''}`,
      time: new Date(),
      read: false
    });

    const sellerNotification = new Notification({
      userId: order.sellerId,
      message: `Order for ${order.product.name} has been cancelled by ${isBuyer ? 'customer' : 'admin'}${reason ? '. Reason: ' + reason : ''}`,
      time: new Date(),
      read: false
    });

    await Promise.all([buyerNotification.save(), sellerNotification.save()]);

    await order.populate(['buyerId', 'sellerId'], 'name email businessName');

    ApiResponse.success(res, { order }, 'Order cancelled successfully');

  } catch (error) {
    console.error('Cancel order error:', error);
    ApiResponse.serverError(res, 'Failed to cancel order');
  }
};

// @desc    Add order rating and review
// @route   PUT /api/orders/:id/review
// @access  Private (Buyer only)
const addOrderReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, review } = req.body;

    if (!Validators.isValidObjectId(id)) {
      return ApiResponse.badRequest(res, 'Invalid order ID');
    }

    // Validation
    if (!rating || rating < 1 || rating > 5) {
      return ApiResponse.badRequest(res, 'Rating must be between 1 and 5');
    }

    const order = await Order.findById(id);

    if (!order) {
      return ApiResponse.notFound(res, 'Order not found');
    }

    // Check authorization (buyer only)
    if (order.buyerId.toString() !== req.user._id.toString()) {
      return ApiResponse.forbidden(res, 'You can only review your own orders');
    }

    // Check if order is delivered
    if (order.status !== 'delivered') {
      return ApiResponse.badRequest(res, 'You can only review delivered orders');
    }

    // Add review
    order.rating = rating;
    order.review = review || '';
    await order.save();

    // Update product rating
    const product = await Product.findById(order.product.id);
    if (product) {
      const totalReviews = product.reviews + 1;
      const newRating = ((product.rating * product.reviews) + rating) / totalReviews;
      
      await Product.findByIdAndUpdate(order.product.id, {
        rating: newRating,
        reviews: totalReviews
      });
    }

    ApiResponse.success(res, { order }, 'Review added successfully');

  } catch (error) {
    console.error('Add order review error:', error);
    ApiResponse.serverError(res, 'Failed to add review');
  }
};

// @desc    Get order statistics
// @route   GET /api/orders/stats
// @access  Private (Admin only)
const getOrderStats = async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    
    const statusStats = await Order.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    const recentOrders = await Order.countDocuments({
      orderDate: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    });

    const totalRevenue = await Order.aggregate([
      { $match: { status: { $nin: ['cancelled'] } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);

    const topProducts = await Order.aggregate([
      { $match: { status: { $nin: ['cancelled'] } } },
      { $group: { 
        _id: '$product.id', 
        name: { $first: '$product.name' },
        totalSold: { $sum: '$quantity' },
        revenue: { $sum: '$totalAmount' }
      }},
      { $sort: { totalSold: -1 } },
      { $limit: 10 }
    ]);

    const stats = {
      total: totalOrders,
      recent: recentOrders,
      totalRevenue: totalRevenue[0]?.total || 0,
      byStatus: statusStats.reduce((acc, curr) => {
        acc[curr._id] = curr.count;
        return acc;
      }, {}),
      topProducts
    };

    ApiResponse.success(res, stats, 'Order statistics retrieved successfully');

  } catch (error) {
    console.error('Get order stats error:', error);
    ApiResponse.serverError(res, 'Failed to get order statistics');
  }
};

// @desc    Get orders by seller
// @route   GET /api/orders/seller/:sellerId
// @access  Private (Seller can see own, Admin can see all)
const getOrdersBySeller = async (req, res) => {
  try {
    const { sellerId } = req.params;
    const {
      page = 1,
      limit = 10,
      status,
      sortBy = 'orderDate',
      sortOrder = 'desc'
    } = req.query;

    if (!Validators.isValidObjectId(sellerId)) {
      return ApiResponse.badRequest(res, 'Invalid seller ID');
    }

    // Check authorization
    if (req.user._id.toString() !== sellerId && req.user.role !== 'admin') {
      return ApiResponse.forbidden(res, 'You can only view your own orders');
    }

    // Build filters
    const filters = { sellerId };
    if (status) {
      filters.status = status;
    }

    // Pagination options
    const paginationOptions = DatabaseUtils.getPaginationOptions(page, limit);
    const sortOptions = DatabaseUtils.buildSortOptions(sortBy, sortOrder);

    // Get orders
    const orders = await Order.find(filters)
      .populate('buyerId', 'name email phone')
      .sort(sortOptions)
      .limit(paginationOptions.limit)
      .skip(paginationOptions.skip);

    // Get total count for pagination
    const total = await Order.countDocuments(filters);

    const pagination = {
      page: paginationOptions.page,
      limit: paginationOptions.limit,
      total,
      pages: Math.ceil(total / paginationOptions.limit)
    };

    ApiResponse.paginated(res, orders, pagination, 'Seller orders retrieved successfully');

  } catch (error) {
    console.error('Get orders by seller error:', error);
    ApiResponse.serverError(res, 'Failed to get seller orders');
  }
};

module.exports = {
  getAllOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  cancelOrder,
  addOrderReview,
  getOrderStats,
  getOrdersBySeller
};
