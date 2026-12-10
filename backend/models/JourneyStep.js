const mongoose = require("mongoose");

const journeyStepSchema = new mongoose.Schema({
  productId: { type: String, required: true, lowercase: true, index: true },
  action: {
    type: String,
    enum: ["registered", "transferred", "sold"],
    required: true,
  },
  actorRole: { type: String, required: true },
  status: {
    type: String,
    enum: ["Manufactured", "InTransit", "Retail", "Sold"],
    required: true,
  },
  txId: { type: String, required: true },
  explorerUrl: { type: String, default: "" },
  timestamp: { type: Date, default: Date.now },
});

module.exports = mongoose.model("JourneyStep", journeyStepSchema);
