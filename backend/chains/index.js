const ethereumAdapter = require("./ethereumAdapter");
const algorandAdapter = require("./algorandAdapter");
const { AppError } = require("../middleware/errorHandler");

function getChainAdapter(chain) {
  if (chain === "ethereum") return ethereumAdapter;
  if (chain === "algorand") return algorandAdapter;
  throw new AppError(`Unsupported chain "${chain}". Use "ethereum" or "algorand".`, 400);
}

module.exports = { getChainAdapter };
