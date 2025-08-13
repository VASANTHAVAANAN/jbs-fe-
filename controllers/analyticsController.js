const Order = require('../models/order');
const Job = require('../models/job');
const ApiResponse = require('../utils/ApiResponse');

// Get sales stats
exports.getSalesStats = async (req, res) => {
  try {
    const stats = await Order.aggregate([
      { $group: { _id: null, totalSales: { $sum: '$totalAmount' }, orderCount: { $sum: 1 } } }
    ]);
    return ApiResponse.success(res, stats[0] || { totalSales: 0, orderCount: 0 });
  } catch (error) {
    console.error('Error fetching sales stats:', error);
    return ApiResponse.serverError(res, 'Error fetching sales stats');
  }
};

// Get job stats
exports.getJobStats = async (req, res) => {
  try {
    const jobCount = await Job.countDocuments();
    return ApiResponse.success(res, { jobCount });
  } catch (error) {
    console.error('Error fetching job stats:', error);
    return ApiResponse.serverError(res, 'Error fetching job stats');
  }
};
