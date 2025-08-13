const mongoose = require('mongoose');

const variationSchema = new mongoose.Schema({
  variationName: String,
  variationType: String,
  variationPrice: Number,
  variationStock: Number,
  variationSku: String,
  variationDescription: String
});

const quantityPricingSchema = new mongoose.Schema({
  range: String,
  sellerPrice: Number,
  marketPrice: Number
});

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  seller: String,
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  price: Number,
  originalPrice: Number,
  category: String,
  rating: Number,
  reviews: Number,
  image: String,
  inStock: Boolean,
  isVerified: Boolean,
  quantity: Number,
  brand: String,
  condition: String,
  isB2B: Boolean,
  quantityPricing: [quantityPricingSchema],
  variations: [variationSchema],
  stock: Number,
  status: { type: String, enum: ['active', 'inactive', 'out_of_stock'], default: 'active' },
  features: [String],
  sold: Number,
  views: Number
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);