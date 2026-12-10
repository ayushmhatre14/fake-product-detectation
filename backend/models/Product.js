const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
  productId: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    match: /^0x[0-9a-f]{64}$/,
  },
  name: { type: String, required: true, trim: true },
  batchId: { type: String, required: true, trim: true },
  chain: {
    type: String,
    enum: ["ethereum", "algorand"],
    required: true,
  },
  qrDataUrl: { type: String, required: true },
  status: {
    type: String,
    enum: ["Manufactured", "InTransit", "Retail", "Sold"],
    default: "Manufactured",
  },
  flagged: { type: Boolean, default: false },
  scanCount: { type: Number, default: 0 },
  postSaleScanCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Product", productSchema);
