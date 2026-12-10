/**
 * Evaluates verification rules IN STRICT ORDER:
 * 1. Not found on chain -> NOT_FOUND
 * 2. Flagged by admin -> SUSPICIOUS
 * 3. Status is Sold -> first scan after sale: GENUINE; subsequent scans: ALREADY_SOLD
 * 4. Status not Sold -> increment scanCount; > SCAN_LIMIT => SUSPICIOUS, else GENUINE
 */
function evaluateVerification({ onChainProduct, dbProduct, scanLimit = 10 }) {
  // Rule 1: Not found on chain
  if (!onChainProduct || !onChainProduct.exists) {
    return {
      verdict: "NOT_FOUND",
      message: "Product ID was not found on the blockchain",
      incrementScanCount: false,
      incrementPostSaleScanCount: false,
    };
  }

  // Rule 2: Flagged by admin
  if (dbProduct && dbProduct.flagged) {
    return {
      verdict: "SUSPICIOUS",
      message: "This product has been flagged as suspicious by an administrator",
      incrementScanCount: false,
      incrementPostSaleScanCount: false,
    };
  }

  // Rule 3: Status is Sold
  if (onChainProduct.status === "Sold") {
    const postSaleCount = dbProduct ? dbProduct.postSaleScanCount : 0;
    if (postSaleCount === 0) {
      return {
        verdict: "GENUINE",
        message: "Verified: first scan after sale",
        incrementScanCount: false,
        incrementPostSaleScanCount: true,
      };
    }
    return {
      verdict: "ALREADY_SOLD",
      message: "This code was already verified after sale; it may have been copied",
      incrementScanCount: false,
      incrementPostSaleScanCount: true,
    };
  }

  // Rule 4: Status is not Sold
  const nextScanCount = (dbProduct ? dbProduct.scanCount : 0) + 1;
  if (nextScanCount > scanLimit) {
    return {
      verdict: "SUSPICIOUS",
      message: "Unusually many scans for an unsold product",
      incrementScanCount: true,
      incrementPostSaleScanCount: false,
    };
  }

  return {
    verdict: "GENUINE",
    message: "Authentic product verified on blockchain",
    incrementScanCount: true,
    incrementPostSaleScanCount: false,
  };
}

module.exports = { evaluateVerification };
