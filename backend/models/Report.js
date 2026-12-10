const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema({
  productId: { type: String, required: true, lowercase: true, index: true },
  note: { type: String, required: true, trim: true, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Report", reportSchema);
