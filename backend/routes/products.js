const crypto = require("crypto");
const express = require("express");
const QRCode = require("qrcode");
const Product = require("../models/Product");
const JourneyStep = require("../models/JourneyStep");
const { requireAuth, requireRole } = require("../middleware/auth");
const { getChainAdapter } = require("../chains");
const { AppError } = require("../middleware/errorHandler");

const router = express.Router();

function normalizeProductId(rawId) {
  const id = String(rawId || "").trim().toLowerCase();
  if (!/^0x[0-9a-f]{64}$/.test(id)) {
    throw new AppError("Invalid product ID (expected 32-byte 0x-prefixed hex)", 400);
  }
  return id;
}

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 }).lean();
    res.json({ products });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const productId = normalizeProductId(req.params.id);
    const product = await Product.findOne({ productId }).lean();
    if (!product) {
      throw new AppError("Product not found", 404);
    }
    const journey = await JourneyStep.find({ productId })
      .sort({ timestamp: 1 })
      .lean();
    res.json({ product, journey });
  } catch (err) {
    next(err);
  }
});

router.post("/", requireAuth, requireRole("manufacturer"), async (req, res, next) => {
  try {
    const { name, batchId, chain } = req.body;
    if (!name || !batchId || !chain) {
      throw new AppError("name, batchId, and chain are required", 400);
    }

    const adapter = getChainAdapter(chain);
    const productId = "0x" + crypto.randomBytes(32).toString("hex");

    const chainResult = await adapter.registerProduct({
      productId,
      name: String(name).trim(),
      batchId: String(batchId).trim(),
    });

    const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
    const verifyUrl = `${frontendUrl}/verify/${productId}`;
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 320, margin: 2 });

    const product = await Product.create({
      productId,
      name: String(name).trim(),
      batchId: String(batchId).trim(),
      chain,
      qrDataUrl,
      status: chainResult.status,
    });

    const journeyStep = await JourneyStep.create({
      productId,
      action: "registered",
      actorRole: req.user.role,
      status: chainResult.status,
      txId: chainResult.txId,
      explorerUrl: chainResult.explorerUrl,
    });

    res.status(201).json({ product, journeyStep, verifyUrl });
  } catch (err) {
    next(err);
  }
});

router.post(
  "/:id/transfer",
  requireAuth,
  requireRole("manufacturer", "distributor"),
  async (req, res, next) => {
    try {
      const productId = normalizeProductId(req.params.id);
      const product = await Product.findOne({ productId });
      if (!product) {
        throw new AppError("Product not found", 404);
      }
      if (product.status === "Sold") {
        throw new AppError("Cannot transfer a product that is already sold", 400);
      }

      let toRole = req.body.toRole;
      if (!toRole && typeof req.body.toRetailer === "boolean") {
        toRole = req.body.toRetailer ? "retailer" : "distributor";
      }
      if (!["distributor", "retailer"].includes(toRole)) {
        throw new AppError('toRole must be "distributor" or "retailer"', 400);
      }
      if (req.user.role === "manufacturer" && product.status !== "Manufactured") {
        throw new AppError(
          `Manufacturer no longer holds this product (current status: ${product.status})`,
          400
        );
      }
      if (req.user.role === "distributor" && product.status !== "InTransit") {
        throw new AppError(
          `Distributor only holds products in InTransit status (current status: ${product.status})`,
          400
        );
      }
      if (req.user.role === "distributor" && toRole !== "retailer") {
        throw new AppError("Distributors can only transfer products to a retailer", 400);
      }

      const adapter = getChainAdapter(product.chain);
      const chainResult = await adapter.transferProduct({
        productId,
        fromRole: req.user.role,
        toRole,
      });

      product.status = chainResult.status;
      await product.save();

      const journeyStep = await JourneyStep.create({
        productId,
        action: "transferred",
        actorRole: req.user.role,
        status: chainResult.status,
        txId: chainResult.txId,
        explorerUrl: chainResult.explorerUrl,
      });

      res.json({ product, journeyStep });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/:id/sold",
  requireAuth,
  requireRole("retailer"),
  async (req, res, next) => {
    try {
      const productId = normalizeProductId(req.params.id);
      const product = await Product.findOne({ productId });
      if (!product) {
        throw new AppError("Product not found", 404);
      }
      if (product.status === "Sold") {
        throw new AppError("Product is already marked as sold", 400);
      }
      if (product.status !== "Retail") {
        throw new AppError(
          `Product must be transferred to the Retailer (status: Retail) before marking as Sold. Current status: ${product.status}`,
          400
        );
      }

      const adapter = getChainAdapter(product.chain);
      const chainResult = await adapter.markSold({
        productId,
        actorRole: req.user.role,
      });

      product.status = "Sold";
      await product.save();

      const journeyStep = await JourneyStep.create({
        productId,
        action: "sold",
        actorRole: req.user.role,
        status: "Sold",
        txId: chainResult.txId,
        explorerUrl: chainResult.explorerUrl,
      });

      res.json({ product, journeyStep });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
