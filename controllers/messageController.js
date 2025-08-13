const mongoose = require('mongoose');
const Message = require('../models/Message');
const MessageThread = require('../models/MessageThread');
const Notification = require('../models/Notification');
const User = require('../models/User');
const ApiResponse = require('../utils/response');

// Helpers
const getThreadForUsers = async (userAId, userBId) => {
  return MessageThread.findOne({ participants: { $all: [userAId, userBId] } });
};

// Create or fetch a thread between two users
exports.createOrGetThread = async (req, res) => {
  try {
    const { userId, subject = '', type = 'general', avatar } = req.body;
    if (!userId) return ApiResponse.badRequest(res, 'userId is required');

    const me = req.user._id;
    const other = new mongoose.Types.ObjectId(userId);

    let thread = await getThreadForUsers(me, other);
    if (!thread) {
      thread = await MessageThread.create({
        subject,
        type,
        avatar,
        participants: [me, other],
        lastMessage: '',
        lastMessageAt: new Date(),
      });
    }

    return ApiResponse.success(res, thread, 'Thread ready');
  } catch (err) {
    return ApiResponse.serverError(res, err.message);
  }
};

// List threads with search/filter/sort/pagination
exports.getThreads = async (req, res) => {
  try {
    const { page = 1, limit = 20, search, type, unread } = req.query;
    const filters = { participants: req.user._id };
    if (type && type !== 'all') filters.type = type;
    if (unread === 'true') filters.unread = true;
    if (search) filters.subject = { $regex: search, $options: 'i' };

    const skip = (Number(page) - 1) * Number(limit);
    const [threads, total] = await Promise.all([
      MessageThread.find(filters)
        .sort({ lastMessageAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      MessageThread.countDocuments(filters),
    ]);

    return ApiResponse.paginated(res, threads, { page: Number(page), limit: Number(limit), total }, 'Threads fetched');
  } catch (err) {
    return ApiResponse.serverError(res, err.message);
  }
};

// Send message (text or with attachments)
exports.sendMessage = async (req, res) => {
  try {
    const { threadId } = req.params;
    const { message = '', attachments = [] } = req.body;

    const thread = await MessageThread.findById(threadId);
    if (!thread) return ApiResponse.notFound(res, 'Thread not found');

    // Check block status
    const isBlocked = thread.blockedPairs?.some(
      (b) => b.blocked?.toString() === req.user._id.toString()
    );
    if (isBlocked) return ApiResponse.forbidden(res, 'You are blocked in this thread');

    const newMessage = await Message.create({
      threadId: thread._id,
      sender: req.user._id,
      message,
      attachments,
      status: 'sent',
      timestamp: new Date(),
      isOwner: true,
    });

    // Update thread
    await MessageThread.findByIdAndUpdate(thread._id, {
      lastMessage: message || (attachments?.length ? 'Attachment' : ''),
      lastMessageAt: new Date(),
      unread: true,
    });

    // Notify recipient
    const recipientId = thread.participants.find((id) => id.toString() !== req.user._id.toString());
    if (recipientId) {
      await Notification.create({
        userId: recipientId,
        message: `New message from ${(await User.findById(req.user._id)).name || 'User'}`,
        time: new Date(),
        read: false,
      });
    }

    // TODO: Real-time push via websockets (emit to room `thread:{threadId}`)

    return ApiResponse.created(res, newMessage, 'Message sent');
  } catch (err) {
    return ApiResponse.serverError(res, err.message);
  }
};

// Mark messages delivered or read
exports.updateStatus = async (req, res) => {
  try {
    const { threadId } = req.params;
    const { status, messageIds } = req.body; // status: delivered|read
    if (!['delivered', 'read'].includes(status)) return ApiResponse.badRequest(res, 'Invalid status');

    const update = { status };
    if (status === 'delivered') update.deliveredAt = new Date();
    if (status === 'read') update.readAt = new Date();

    const filter = { threadId };
    if (Array.isArray(messageIds) && messageIds.length) filter._id = { $in: messageIds };

    const result = await Message.updateMany(filter, { $set: update });

    if (status === 'read') {
      await MessageThread.findByIdAndUpdate(threadId, { unread: false });
    }

    return ApiResponse.success(res, { modified: result.modifiedCount }, 'Status updated');
  } catch (err) {
    return ApiResponse.serverError(res, err.message);
  }
};

// Search messages within a thread
exports.searchMessages = async (req, res) => {
  try {
    const { threadId } = req.params;
    const { q, page = 1, limit = 20 } = req.query;
    const filters = { threadId };
    if (q) filters.$text = { $search: q };

    const skip = (Number(page) - 1) * Number(limit);
    const [messages, total] = await Promise.all([
      Message.find(filters).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Message.countDocuments(filters),
    ]);

    return ApiResponse.paginated(res, messages, { page: Number(page), limit: Number(limit), total }, 'Messages fetched');
  } catch (err) {
    return ApiResponse.serverError(res, err.message);
  }
};

// Bulk delete messages
exports.bulkDelete = async (req, res) => {
  try {
    const { messageIds = [] } = req.body;
    if (!Array.isArray(messageIds) || !messageIds.length) return ApiResponse.badRequest(res, 'messageIds required');
    const result = await Message.deleteMany({ _id: { $in: messageIds } });
    return ApiResponse.success(res, { deleted: result.deletedCount }, 'Messages deleted');
  } catch (err) {
    return ApiResponse.serverError(res, err.message);
  }
};

// Block or unblock a user in a thread
exports.blockUser = async (req, res) => {
  try {
    const { threadId } = req.params;
    const { blockedUserId } = req.body;
    const blockerId = req.user._id;

    const thread = await MessageThread.findById(threadId);
    if (!thread) return ApiResponse.notFound(res, 'Thread not found');

    thread.blockedPairs = thread.blockedPairs || [];
    thread.blockedPairs.push({ blocker: blockerId, blocked: blockedUserId, at: new Date() });
    await thread.save();

    return ApiResponse.success(res, thread, 'User blocked in thread');
  } catch (err) {
    return ApiResponse.serverError(res, err.message);
  }
};

exports.unblockUser = async (req, res) => {
  try {
    const { threadId } = req.params;
    const { blockedUserId } = req.body;
    const blockerId = req.user._id;

    const thread = await MessageThread.findByIdAndUpdate(
      threadId,
      { $pull: { blockedPairs: { blocker: blockerId, blocked: blockedUserId } } },
      { new: true }
    );
    if (!thread) return ApiResponse.notFound(res, 'Thread not found');

    return ApiResponse.success(res, thread, 'User unblocked');
  } catch (err) {
    return ApiResponse.serverError(res, err.message);
  }
};

// Message analytics for a user
exports.analytics = async (req, res) => {
  try {
    const userId = req.user._id;
    const [totalThreads, totalMessages, unreadThreads, last30Days] = await Promise.all([
      MessageThread.countDocuments({ participants: userId }),
      Message.countDocuments({ sender: userId }),
      MessageThread.countDocuments({ participants: userId, unread: true }),
      Message.aggregate([
        { $match: { sender: userId, createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);

    return ApiResponse.success(res, { totalThreads, totalMessages, unreadThreads, last30Days }, 'Analytics');
  } catch (err) {
    return ApiResponse.serverError(res, err.message);
  }
};


