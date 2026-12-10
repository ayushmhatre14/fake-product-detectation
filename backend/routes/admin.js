const express = require("express");
const Product = require("../models/Product");
const ScanLog = require("../models/ScanLog");
const Report = require("../models/Report");
const { requireAuth, requireRole } = require("../middleware/auth");
const { AppError } = require("../middleware/errorHandler");

const router = express.Router();

router.use(requireAuth, requireRole("admin"));

router.get("/stats", async (req, res, next) => {
  try {
    const [
      totalProducts,
      flaggedProducts,
      totalScans,
      genuineScans,
      alreadySoldScans,
      suspiciousScans,
      notFoundScans,
      totalReports,
      scansPerDayRaw,
    ] = await Promise.all([
      Product.countDocuments(),
      Product.countDocuments({ flagged: true }),
      ScanLog.countDocuments(),
      ScanLog.countDocuments({ verdict: "GENUINE" }),
      ScanLog.countDocuments({ verdict: "ALREADY_SOLD" }),
      ScanLog.countDocuments({ verdict: "SUSPICIOUS" }),
      ScanLog.countDocuments({ verdict: "NOT_FOUND" }),
      Report.countDocuments(),
      ScanLog.aggregate([
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$timestamp" },
            },
            total: { $sum: 1 },
            genuine: {
              $sum: { $cond: [{ $eq: ["$verdict", "GENUINE"] }, 1, 0] },
            },
            alreadySold: {
              $sum: { $cond: [{ $eq: ["$verdict", "ALREADY_SOLD"] }, 1, 0] },
            },
            suspicious: {
              $sum: { $cond: [{ $eq: ["$verdict", "SUSPICIOUS"] }, 1, 0] },
            },
            notFound: {
              $sum: { $cond: [{ $eq: ["$verdict", "NOT_FOUND"] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const scansPerDay = scansPerDayRaw.map((row) => ({
      date: row._id,
      total: row.total,
      genuine: row.genuine,
      alreadySold: row.alreadySold,
      suspicious: row.suspicious,
      notFound: row.notFound,
    }));

    res.json({
      totals: {
        totalProducts,
        flaggedProducts,
        totalScans,
        genuineScans,
        alreadySoldScans,
        suspiciousScans,
        notFoundScans,
        totalReports,
      },
      scansPerDay,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/scans", async (req, res, next) => {
  try {
    const scans = await ScanLog.find({
      verdict: { $in: ["SUSPICIOUS", "ALREADY_SOLD"] },
    })
      .sort({ timestamp: -1 })
      .limit(100)
      .lean();

    const productIds = [...new Set(scans.map((s) => s.productId))];
    const products = await Product.find({ productId: { $in: productIds } }).lean();
    const productMap = new Map(products.map((p) => [p.productId, p]));

    const enrichedScans = scans.map((scan) => {
      const prod = productMap.get(scan.productId);
      return {
        ...scan,
        productName: prod?.name || "Unknown",
        chain: prod?.chain || null,
        status: prod?.status || null,
        flagged: Boolean(prod?.flagged),
      };
    });

    const reports = await Report.find().sort({ createdAt: -1 }).limit(100).lean();

    res.json({ scans: enrichedScans, reports });
  } catch (err) {
    next(err);
  }
});

router.post("/products/:id/flag", async (req, res, next) => {
  try {
    const productId = String(req.params.id || "").trim().toLowerCase();
    const product = await Product.findOne({ productId });
    if (!product) {
      throw new AppError("Product not found", 404);
    }

    if (typeof req.body?.flagged === "boolean") {
      product.flagged = req.body.flagged;
    } else {
      product.flagged = !product.flagged;
    }
    await product.save();

    res.json({ product });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
