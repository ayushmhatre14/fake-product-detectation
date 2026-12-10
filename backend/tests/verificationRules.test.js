const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateVerification } = require("../services/verificationRules");
const { getChainAdapter } = require("../chains");

test("Rule 1: Not found on chain returns NOT_FOUND", () => {
  const result = evaluateVerification({
    onChainProduct: { exists: false },
    dbProduct: null,
    scanLimit: 10,
  });
  assert.equal(result.verdict, "NOT_FOUND");
  assert.equal(result.incrementScanCount, false);
  assert.equal(result.incrementPostSaleScanCount, false);
});

test("Rule 2: Flagged by admin returns SUSPICIOUS even if valid on chain", () => {
  const result = evaluateVerification({
    onChainProduct: { exists: true, status: "Retail" },
    dbProduct: { flagged: true, scanCount: 1, postSaleScanCount: 0 },
    scanLimit: 10,
  });
  assert.equal(result.verdict, "SUSPICIOUS");
  assert.equal(result.incrementScanCount, false);
});

test("Rule 3a: Sold product first post-sale scan returns GENUINE", () => {
  const result = evaluateVerification({
    onChainProduct: { exists: true, status: "Sold" },
    dbProduct: { flagged: false, scanCount: 2, postSaleScanCount: 0 },
    scanLimit: 10,
  });
  assert.equal(result.verdict, "GENUINE");
  assert.equal(result.message, "Verified: first scan after sale");
  assert.equal(result.incrementPostSaleScanCount, true);
  assert.equal(result.incrementScanCount, false);
});

test("Rule 3b: Sold product repeat post-sale scan returns ALREADY_SOLD", () => {
  const result = evaluateVerification({
    onChainProduct: { exists: true, status: "Sold" },
    dbProduct: { flagged: false, scanCount: 2, postSaleScanCount: 1 },
    scanLimit: 10,
  });
  assert.equal(result.verdict, "ALREADY_SOLD");
  assert.equal(
    result.message,
    "This code was already verified after sale; it may have been copied"
  );
  assert.equal(result.incrementPostSaleScanCount, true);
});

test("Rule 4a: Unsold product within SCAN_LIMIT returns GENUINE", () => {
  const result = evaluateVerification({
    onChainProduct: { exists: true, status: "InTransit" },
    dbProduct: { flagged: false, scanCount: 9, postSaleScanCount: 0 },
    scanLimit: 10,
  });
  assert.equal(result.verdict, "GENUINE");
  assert.equal(result.incrementScanCount, true);
});

test("Rule 4b: Unsold product exceeding SCAN_LIMIT returns SUSPICIOUS", () => {
  const result = evaluateVerification({
    onChainProduct: { exists: true, status: "Manufactured" },
    dbProduct: { flagged: false, scanCount: 10, postSaleScanCount: 0 },
    scanLimit: 10,
  });
  assert.equal(result.verdict, "SUSPICIOUS");
  assert.equal(result.message, "Unusually many scans for an unsold product");
  assert.equal(result.incrementScanCount, true);
});

test("Chain adapter factory returns adapters for ethereum and algorand", () => {
  const eth = getChainAdapter("ethereum");
  const algo = getChainAdapter("algorand");
  for (const adapter of [eth, algo]) {
    assert.equal(typeof adapter.registerProduct, "function");
    assert.equal(typeof adapter.transferProduct, "function");
    assert.equal(typeof adapter.markSold, "function");
    assert.equal(typeof adapter.getProduct, "function");
  }
  assert.throws(() => getChainAdapter("solana"), /Unsupported chain/);
});
