const mongoose = require("mongoose");

const scanLogSchema = new mongoose.Schema({
  productId: { type: String, required: true, lowercase: true, index: true },
  timestamp: { type: Date, default: Date.now, index: true },
  verdict: {
    type: String,
    enum: ["GENUINE", "ALREADY_SOLD", "SUSPICIOUS", "NOT_FOUND"],
    required: true,
  },
});

module.exports = mongoose.model("ScanLog", scanLogSchema);
