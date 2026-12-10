require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const crypto = require("crypto");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const QRCode = require("qrcode");

const User = require("../models/User");
const Product = require("../models/Product");
const JourneyStep = require("../models/JourneyStep");
const ScanLog = require("../models/ScanLog");
const Report = require("../models/Report");
const { getChainAdapter } = require("../chains");

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/fake-product-detection";
const FRONTEND_URL = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
const SCAN_LIMIT = Number(process.env.SCAN_LIMIT || 10);

function randomProductId() {
  return "0x" + crypto.randomBytes(32).toString("hex");
}

async function ensureUsers() {
  const demoUsers = [
    { name: "Acme Manufacturer", email: "manufacturer@demo.local", role: "manufacturer" },
    { name: "FastShip Distributor", email: "distributor@demo.local", role: "distributor" },
    { name: "City Retailer", email: "retailer@demo.local", role: "retailer" },
    { name: "System Admin", email: "admin@demo.local", role: "admin" },
  ];

  const passwordHash = await bcrypt.hash("password123", 10);
  for (const u of demoUsers) {
    await User.updateOne(
      { email: u.email },
      { $setOnInsert: { ...u, passwordHash } },
      { upsert: true }
    );
  }
  console.log("Demo users ready (password: password123):", demoUsers.map((u) => u.email).join(", "));
}

async function seedChainProduct({ chain, name, batchId, steps }) {
  const adapter = getChainAdapter(chain);
  const productId = randomProductId();
  const verifyUrl = `${FRONTEND_URL}/verify/${productId}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 320, margin: 2 });

  const reg = await adapter.registerProduct({ productId, name, batchId });
  let currentStatus = reg.status;

  await Product.create({
    productId,
    name,
    batchId,
    chain,
    qrDataUrl,
    status: currentStatus,
  });

  await JourneyStep.create({
    productId,
    action: "registered",
    actorRole: "manufacturer",
    status: reg.status,
    txId: reg.txId,
    explorerUrl: reg.explorerUrl,
  });

  for (const step of steps) {
    if (step.type === "transfer") {
      const res = await adapter.transferProduct({
        productId,
        fromRole: step.fromRole,
        toRole: step.toRole,
      });
      currentStatus = res.status;
      await JourneyStep.create({
        productId,
        action: "transferred",
        actorRole: step.fromRole,
        status: res.status,
        txId: res.txId,
        explorerUrl: res.explorerUrl,
      });
    } else if (step.type === "sold") {
      const res = await adapter.markSold({ productId, actorRole: "retailer" });
      currentStatus = res.status;
      await JourneyStep.create({
        productId,
        action: "sold",
        actorRole: "retailer",
        status: res.status,
        txId: res.txId,
        explorerUrl: res.explorerUrl,
      });
    }
  }

  await Product.updateOne({ productId }, { status: currentStatus });
  return productId;
}

async function simulateScans(productId, verdicts, { scanCountDelta = 0, postSaleDelta = 0 }) {
  const now = Date.now();
  for (let i = 0; i < verdicts.length; i++) {
    await ScanLog.create({
      productId,
      verdict: verdicts[i],
      // Spread timestamps across recent hours/days so the Admin chart looks informative
      timestamp: new Date(now - (verdicts.length - 1 - i) * 3600 * 1000),
    });
  }
  await Product.updateOne(
    { productId },
    { $inc: { scanCount: scanCountDelta, postSaleScanCount: postSaleDelta } }
  );
}

async function seedChain(chain) {
  console.log(`\n--- Seeding ${chain.toUpperCase()} products ---`);
  // Product 1: Full lifecycle -> Sold -> 1 genuine post-sale scan -> 1 ALREADY_SOLD scan
  const soldId = await seedChainProduct({
    chain,
    name: chain === "ethereum" ? "Smart Watch X1" : "Organic Honey Jar",
    batchId: `${chain.toUpperCase()}-BATCH-01`,
    steps: [
      { type: "transfer", fromRole: "manufacturer", toRole: "distributor" },
      { type: "transfer", fromRole: "distributor", toRole: "retailer" },
      { type: "sold" },
    ],
  });
  await simulateScans(soldId, ["GENUINE", "ALREADY_SOLD"], { postSaleDelta: 2 });
  console.log(`[${chain}] Sold product seeded (with ALREADY_SOLD repeat scan): ${soldId}`);

  // Product 2: Unsold InTransit -> exceed SCAN_LIMIT -> SUSPICIOUS + Report
  const suspiciousId = await seedChainProduct({
    chain,
    name: chain === "ethereum" ? "Wireless Earbuds Pro" : "Luxury Leather Bag",
    batchId: `${chain.toUpperCase()}-BATCH-02`,
    steps: [{ type: "transfer", fromRole: "manufacturer", toRole: "distributor" }],
  });
  const scanVerdicts = Array.from({ length: SCAN_LIMIT }, () => "GENUINE");
  scanVerdicts.push("SUSPICIOUS");
  await simulateScans(suspiciousId, scanVerdicts, { scanCountDelta: SCAN_LIMIT + 1 });

  await Report.create({
    productId: suspiciousId,
    note: `Repeated QR scans noticed for unsold ${chain} batch item.`,
  });
  console.log(`[${chain}] Suspicious over-scanned product seeded: ${suspiciousId}`);
}

async function main() {
  await mongoose.connect(MONGODB_URI);
  console.log("Connected to MongoDB:", MONGODB_URI);

  await ensureUsers();

  for (const chain of ["ethereum", "algorand"]) {
    try {
      await seedChain(chain);
    } catch (err) {
      console.warn(
        `[WARN] Skipping ${chain} on-chain seed (${err.message}). ` +
          `Make sure ${chain} contract is deployed and .env keys/mnemonics are set.`
      );
    }
  }

  // Also add one NOT_FOUND scan sample for admin analytics
  await ScanLog.create({
    productId: randomProductId(),
    verdict: "NOT_FOUND",
    timestamp: new Date(Date.now() - 24 * 3600 * 1000),
  });

  console.log("\nSeed completed.");
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
