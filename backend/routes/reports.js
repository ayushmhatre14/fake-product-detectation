const express = require("express");
const Report = require("../models/Report");
const { AppError } = require("../middleware/errorHandler");

const router = express.Router();

router.post("/", async (req, res, next) => {
  try {
    const productId = String(req.body.productId || "").trim().toLowerCase();
    const note = String(req.body.note || "").trim();

    if (!/^0x[0-9a-f]{64}$/.test(productId)) {
      throw new AppError("Invalid product ID (expected 32-byte 0x hex)", 400);
    }
    if (!note) {
      throw new AppError("Report note is required", 400);
    }

    const report = await Report.create({ productId, note });
    res.status(201).json({ report });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
