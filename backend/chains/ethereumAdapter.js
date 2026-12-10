const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");
const { AppError } = require("../middleware/errorHandler");

const STATUS_NAMES = ["Manufactured", "InTransit", "Retail", "Sold"];
const DEFAULT_DEPLOYMENT_PATH = path.resolve(
  __dirname,
  "../../ethereum/deployments/ProductRegistry.json"
);

function loadDeployment() {
  if (!fs.existsSync(DEFAULT_DEPLOYMENT_PATH)) {
    throw new AppError(
      "Ethereum deployment file not found. Run Hardhat deploy script first.",
      500
    );
  }
  return JSON.parse(fs.readFileSync(DEFAULT_DEPLOYMENT_PATH, "utf-8"));
}

function getProvider() {
  const rpcUrl = process.env.ETH_RPC_URL || "http://127.0.0.1:8545";
  return new ethers.JsonRpcProvider(rpcUrl);
}

function getKeyForRole(role) {
  const keys = {
    manufacturer: process.env.ETH_MANUFACTURER_KEY,
    distributor: process.env.ETH_DISTRIBUTOR_KEY,
    retailer: process.env.ETH_RETAILER_KEY,
  };
  const key = keys[role];
  if (!key) {
    throw new AppError(
      `Missing Ethereum private key in .env for role "${role}"`,
      500
    );
  }
  return key;
}

function getContract(role) {
  const deployment = loadDeployment();
  const address = process.env.ETH_CONTRACT_ADDRESS || deployment.address;
  if (!address) {
    throw new AppError("Ethereum contract address is not configured", 500);
  }
  const provider = getProvider();
  if (!role) {
    return new ethers.Contract(address, deployment.abi, provider);
  }
  const wallet = new ethers.Wallet(getKeyForRole(role), provider);
  return {
    contract: new ethers.Contract(address, deployment.abi, wallet),
    wallet,
  };
}

function buildExplorerUrl(txId) {
  const base = (process.env.ETH_EXPLORER_TX_BASE || "").trim();
  return base ? `${base}${txId}` : "";
}

function formatContractError(err) {
  if (err?.code === "BAD_DATA" && err?.value === "0x") {
    return new AppError(
      "ProductRegistry contract was not found on the Ethereum node. If Hardhat node restarted, re-run: npx hardhat run scripts/deploy.js --network localhost",
      500
    );
  }
  const reason = err?.shortMessage || err?.reason || err?.message || "Ethereum transaction failed";
  return new AppError(reason, 400);
}

async function registerProduct({ productId, name, batchId }) {
  try {
    const { contract, wallet } = getContract("manufacturer");
    const tx = await contract.registerProduct(productId, name, batchId);
    const receipt = await tx.wait();
    return {
      txId: receipt.hash,
      explorerUrl: buildExplorerUrl(receipt.hash),
      status: "Manufactured",
      manufacturer: wallet.address,
    };
  } catch (err) {
    throw formatContractError(err);
  }
}

async function transferProduct({ productId, fromRole, toRole }) {
  try {
    const { contract } = getContract(fromRole);
    const { wallet: recipientWallet } = getContract(toRole);
    const toRetailer = toRole === "retailer";
    const tx = await contract.transferProduct(
      productId,
      recipientWallet.address,
      toRetailer
    );
    const receipt = await tx.wait();
    return {
      txId: receipt.hash,
      explorerUrl: buildExplorerUrl(receipt.hash),
      status: toRetailer ? "Retail" : "InTransit",
    };
  } catch (err) {
    throw formatContractError(err);
  }
}

async function markSold({ productId, actorRole = "retailer" }) {
  try {
    const { contract } = getContract(actorRole);
    const tx = await contract.markSold(productId);
    const receipt = await tx.wait();
    return {
      txId: receipt.hash,
      explorerUrl: buildExplorerUrl(receipt.hash),
      status: "Sold",
    };
  } catch (err) {
    throw formatContractError(err);
  }
}

async function getProduct(productId) {
  try {
    const contract = getContract();
    const res = await contract.getProduct(productId);
    return {
      exists: Boolean(res.exists),
      name: res.name,
      batchId: res.batchId,
      manufacturer: res.manufacturer,
      currentOwner: res.currentOwner,
      status: STATUS_NAMES[Number(res.status)] || "Manufactured",
      createdAt: Number(res.createdAt),
    };
  } catch (err) {
    throw formatContractError(err);
  }
}

module.exports = {
  registerProduct,
  transferProduct,
  markSold,
  getProduct,
};
