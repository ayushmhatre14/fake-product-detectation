require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const networks = {
  hardhat: {},
  localhost: {
    url: process.env.ETH_RPC_URL || "http://127.0.0.1:8545",
  },
};

if (process.env.SEPOLIA_RPC_URL && process.env.MANUFACTURER_PRIVATE_KEY) {
  networks.sepolia = {
    url: process.env.SEPOLIA_RPC_URL,
    accounts: [process.env.MANUFACTURER_PRIVATE_KEY],
  };
}

/** @type import("hardhat/config").HardhatUserConfig */
module.exports = {
  solidity: "0.8.20",
  networks,
};
