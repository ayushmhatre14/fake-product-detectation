const fs = require("fs");
const path = require("path");
const algosdk = require("algosdk");
const { AppError } = require("../middleware/errorHandler");

const STATUS_NAMES = ["Manufactured", "InTransit", "Retail", "Sold"];
const DEPLOYMENT_PATH = path.resolve(
  __dirname,
  "../../algorand/deployments/ProductRegistry.json"
);
const ARTIFACT_ARC32_PATH = path.resolve(
  __dirname,
  "../../algorand/contracts/artifacts/ProductRegistry.arc32.json"
);

function loadContractConfig() {
  let deployment = null;
  if (fs.existsSync(DEPLOYMENT_PATH)) {
    deployment = JSON.parse(fs.readFileSync(DEPLOYMENT_PATH, "utf-8"));
  }

  const appId = Number(process.env.ALGO_APP_ID || deployment?.appId || 0);
  if (!appId) {
    throw new AppError(
      "Algorand appId is not configured. Deploy the Algorand contract or set ALGO_APP_ID in .env.",
      500
    );
  }

  let abiJson = deployment?.abi;
  if (!abiJson && fs.existsSync(ARTIFACT_ARC32_PATH)) {
    const arc32 = JSON.parse(fs.readFileSync(ARTIFACT_ARC32_PATH, "utf-8"));
    abiJson = arc32.contract;
  }

  if (!abiJson) {
    throw new AppError(
      "Algorand ABI not found. Compile ProductRegistry with puyapy first.",
      500
    );
  }

  return { appId, contract: new algosdk.ABIContract(abiJson) };
}

function getAlgodClient() {
  const url = process.env.ALGO_NODE_URL || "https://testnet-api.algonode.cloud";
  const token = process.env.ALGO_NODE_TOKEN || "";
  const headers = token ? { "X-Algo-API-Token": token } : {};
  return new algosdk.Algodv2(token, url, "", headers);
}

function getAccountForRole(role) {
  const mnemonics = {
    manufacturer: process.env.ALGO_MANUFACTURER_MNEMONIC,
    distributor: process.env.ALGO_DISTRIBUTOR_MNEMONIC,
    retailer: process.env.ALGO_RETAILER_MNEMONIC,
  };
  const phrase = (mnemonics[role] || "").trim();
  if (!phrase) {
    throw new AppError(
      `Missing Algorand mnemonic in .env for role "${role}"`,
      500
    );
  }
  return algosdk.mnemonicToSecretKey(phrase);
}

function hexIdToBytes32(productId) {
  const clean = productId.startsWith("0x") ? productId.slice(2) : productId;
  if (!/^[0-9a-fA-F]{64}$/.test(clean)) {
    throw new AppError("Product ID must be a 32-byte hex string", 400);
  }
  return Uint8Array.from(Buffer.from(clean, "hex"));
}

function buildExplorerUrl(txId) {
  const base = (process.env.ALGO_EXPLORER_TX_BASE || "").trim();
  return base ? `${base}${txId}` : "";
}

function formatAlgoError(err) {
  if (err instanceof AppError) return err;
  const msg = err?.message || "Algorand transaction failed";
  return new AppError(msg, 400);
}

async function registerProduct({ productId, name, batchId }) {
  try {
    const { appId, contract } = loadContractConfig();
    const client = getAlgodClient();
    const sender = getAccountForRole("manufacturer");
    const idBytes = hexIdToBytes32(productId);
    const suggestedParams = await client.getTransactionParams().do();

    const atc = new algosdk.AtomicTransactionComposer();
    atc.addMethodCall({
      appID: appId,
      method: contract.getMethodByName("create_product"),
      methodArgs: [idBytes, name, batchId],
      sender: sender.addr,
      signer: algosdk.makeBasicAccountTransactionSigner(sender),
      suggestedParams,
      boxes: [{ appIndex: appId, name: idBytes }],
    });

    const result = await atc.execute(client, 4);
    const txId = result.txIDs[0];
    return {
      txId,
      explorerUrl: buildExplorerUrl(txId),
      status: "Manufactured",
      manufacturer: sender.addr.toString(),
    };
  } catch (err) {
    throw formatAlgoError(err);
  }
}

async function transferProduct({ productId, fromRole, toRole }) {
  try {
    const { appId, contract } = loadContractConfig();
    const client = getAlgodClient();
    const sender = getAccountForRole(fromRole);
    const recipient = getAccountForRole(toRole);
    const toRetailer = toRole === "retailer";
    const idBytes = hexIdToBytes32(productId);
    const suggestedParams = await client.getTransactionParams().do();

    const atc = new algosdk.AtomicTransactionComposer();
    atc.addMethodCall({
      appID: appId,
      method: contract.getMethodByName("transfer_product"),
      methodArgs: [idBytes, recipient.addr.toString(), toRetailer],
      sender: sender.addr,
      signer: algosdk.makeBasicAccountTransactionSigner(sender),
      suggestedParams,
      boxes: [{ appIndex: appId, name: idBytes }],
    });

    const result = await atc.execute(client, 4);
    const txId = result.txIDs[0];
    return {
      txId,
      explorerUrl: buildExplorerUrl(txId),
      status: toRetailer ? "Retail" : "InTransit",
    };
  } catch (err) {
    throw formatAlgoError(err);
  }
}

async function markSold({ productId, actorRole = "retailer" }) {
  try {
    const { appId, contract } = loadContractConfig();
    const client = getAlgodClient();
    const sender = getAccountForRole(actorRole);
    const idBytes = hexIdToBytes32(productId);
    const suggestedParams = await client.getTransactionParams().do();

    const atc = new algosdk.AtomicTransactionComposer();
    atc.addMethodCall({
      appID: appId,
      method: contract.getMethodByName("mark_sold"),
      methodArgs: [idBytes],
      sender: sender.addr,
      signer: algosdk.makeBasicAccountTransactionSigner(sender),
      suggestedParams,
      boxes: [{ appIndex: appId, name: idBytes }],
    });

    const result = await atc.execute(client, 4);
    const txId = result.txIDs[0];
    return {
      txId,
      explorerUrl: buildExplorerUrl(txId),
      status: "Sold",
    };
  } catch (err) {
    throw formatAlgoError(err);
  }
}

async function getProduct(productId) {
  try {
    const { appId, contract } = loadContractConfig();
    const client = getAlgodClient();
    const idBytes = hexIdToBytes32(productId);
    const suggestedParams = await client.getTransactionParams().do();

    // Readonly simulate call does not spend ALGO or require a funded signer
    const callerAddress = process.env.ALGO_MANUFACTURER_MNEMONIC
      ? algosdk.mnemonicToSecretKey(process.env.ALGO_MANUFACTURER_MNEMONIC.trim()).addr
      : algosdk.ALGORAND_ZERO_ADDRESS_STRING;

    const atc = new algosdk.AtomicTransactionComposer();
    atc.addMethodCall({
      appID: appId,
      method: contract.getMethodByName("get_product"),
      methodArgs: [idBytes],
      sender: callerAddress,
      signer: algosdk.makeEmptyTransactionSigner(),
      suggestedParams,
      boxes: [{ appIndex: appId, name: idBytes }],
    });

    const simResult = await atc.simulate(client);
    const [record, exists] = simResult.methodResults[0].returnValue;
    const [name, batchId, manufacturer, currentOwner, status, createdAt] = record;

    return {
      exists: Boolean(exists),
      name: String(name),
      batchId: String(batchId),
      manufacturer: manufacturer.toString(),
      currentOwner: currentOwner.toString(),
      status: STATUS_NAMES[Number(status)] || "Manufactured",
      createdAt: Number(createdAt),
    };
  } catch (err) {
    throw formatAlgoError(err);
  }
}

module.exports = {
  registerProduct,
  transferProduct,
  markSold,
  getProduct,
};
