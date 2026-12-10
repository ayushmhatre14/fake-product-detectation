const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying ProductRegistry with manufacturer account:", deployer.address);

  const ProductRegistry = await hre.ethers.getContractFactory("ProductRegistry");
  const registry = await ProductRegistry.deploy();
  await registry.waitForDeployment();

  const contractAddress = await registry.getAddress();
  const network = await hre.ethers.provider.getNetwork();
  const artifact = await hre.artifacts.readArtifact("ProductRegistry");

  const deploymentData = {
    contractName: "ProductRegistry",
    address: contractAddress,
    manufacturer: deployer.address,
    network: hre.network.name,
    chainId: Number(network.chainId),
    deployedAt: new Date().toISOString(),
    abi: artifact.abi,
  };

  const outDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, "ProductRegistry.json");
  fs.writeFileSync(outFile, JSON.stringify(deploymentData, null, 2));

  console.log("ProductRegistry deployed to:", contractAddress);
  console.log("Saved ABI & address to:", outFile);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
