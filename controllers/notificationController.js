const Notification = require('../models/Notification');
const ApiResponse = require('../utils/ApiResponse');

// Get notifications for a user
exports.getUserNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50);
    return ApiResponse.success(res, notifications);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return ApiResponse.serverError(res, 'Error fetching notifications');
  }
};

// Mark a single notification as read
exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { 
        read: true,
        readAt: new Date()
      },
      { new: true }
    );
    
    if (!notification) {
      return ApiResponse.notFound(res, 'Notification not found');
    }
    
    return ApiResponse.success(res, notification, 'Notification marked as read');
  } catch (error) {
    console.error('Error updating notification:', error);
    return ApiResponse.serverError(res, 'Error updating notification');
  }
};

// Mark all notifications as read
exports.markAllAsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { userId: req.user._id, read: false },
      { 
        read: true,
        readAt: new Date()
      }
    );
    
    return ApiResponse.success(res, { modifiedCount: result.nModified }, 'All notifications marked as read');
  } catch (error) {
    console.error('Error updating notifications:', error);
    return ApiResponse.serverError(res, 'Error updating notifications');
  }
};

// Create a notification
exports.createNotification = async ({ userId, type, message, relatedId = null }) => {
  try {
    const notification = await Notification.create({
      userId,
      type,
      message,
      relatedId,
      read: false,
      createdAt: new Date()
    });
    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
};

// Delete notifications older than 30 days
exports.cleanupOldNotifications = async () => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const result = await Notification.deleteMany({
      createdAt: { $lt: thirtyDaysAgo }
    });

    console.log(`Deleted ${result.deletedCount} old notifications`);
    return result;
  } catch (error) {
    console.error('Error cleaning up old notifications:', error);
    throw error;
  }
};
