const mongoose = require('mongoose');

const trackingSchema = new mongoose.Schema({
  step: String,
  status: String,
  time: Date
});

const orderSchema = new mongoose.Schema({
  product: {
    id: String,
    name: String,
    image: String,
    price: Number,
    originalPrice: Number,
    seller: String,
    sellerId: String
  },
  quantity: Number,
  totalAmount: Number,
  orderDate: Date,
  status: String,
  deliveryCharges: Number,
  tracking: [trackingSchema],
  rating: Number,
  review: String,
  buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);