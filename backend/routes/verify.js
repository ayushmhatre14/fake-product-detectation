const express = require("express");
const Product = require("../models/Product");
const JourneyStep = require("../models/JourneyStep");
const ScanLog = require("../models/ScanLog");
const { getChainAdapter } = require("../chains");
const { evaluateVerification } = require("../services/verificationRules");
const { AppError } = require("../middleware/errorHandler");

const router = express.Router();

router.get("/:id", async (req, res, next) => {
  try {
    const productId = String(req.params.id || "").trim().toLowerCase();
    if (!/^0x[0-9a-f]{64}$/.test(productId)) {
      throw new AppError("Invalid product ID format (expected 32-byte 0x hex)", 400);
    }

    const dbProduct = await Product.findOne({ productId });
    let onChainProduct = { exists: false };

    if (dbProduct) {
      const adapter = getChainAdapter(dbProduct.chain);
      onChainProduct = await adapter.getProduct(productId);
    } else {
      // Unknown in DB: safely check configured chain adapters without throwing if one isn't deployed
      for (const chain of ["ethereum", "algorand"]) {
        try {
          const candidate = await getChainAdapter(chain).getProduct(productId);
          if (candidate.exists) {
            onChainProduct = { ...candidate, chain };
            break;
          }
        } catch {
          // Ignore unconfigured chain when checking an unknown ID
        }
      }
    }

    const scanLimit = Number(process.env.SCAN_LIMIT || 10);
    const evaluation = evaluateVerification({
      onChainProduct,
      dbProduct,
      scanLimit,
    });

    if (dbProduct) {
      if (evaluation.incrementScanCount) {
        dbProduct.scanCount += 1;
      }
      if (evaluation.incrementPostSaleScanCount) {
        dbProduct.postSaleScanCount += 1;
      }
      await dbProduct.save();
    }

    await ScanLog.create({
      productId,
      verdict: evaluation.verdict,
    });

    const journey = await JourneyStep.find({ productId })
      .sort({ timestamp: 1 })
      .lean();

    const chainName = dbProduct?.chain || onChainProduct.chain || null;

    res.json({
      found: Boolean(onChainProduct.exists),
      chain: chainName,
      productId,
      name: onChainProduct.exists ? onChainProduct.name : null,
      batchId: onChainProduct.exists ? onChainProduct.batchId : null,
      status: onChainProduct.exists ? onChainProduct.status : null,
      manufacturer: onChainProduct.exists ? onChainProduct.manufacturer : null,
      currentOwner: onChainProduct.exists ? onChainProduct.currentOwner : null,
      flagged: Boolean(dbProduct?.flagged),
      journey,
      scanCount: dbProduct ? dbProduct.scanCount : 0,
      postSaleScanCount: dbProduct ? dbProduct.postSaleScanCount : 0,
      verdict: evaluation.verdict,
      message: evaluation.message,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
