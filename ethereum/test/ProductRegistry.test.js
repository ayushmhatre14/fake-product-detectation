const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ProductRegistry", function () {
  let registry;
  let manufacturer;
  let distributor;
  let retailer;
  let stranger;

  const sampleId = ethers.encodeBytes32String("PROD-001");
  const unknownId = ethers.encodeBytes32String("UNKNOWN-999");

  beforeEach(async function () {
    [manufacturer, distributor, retailer, stranger] = await ethers.getSigners();
    const ProductRegistry = await ethers.getContractFactory("ProductRegistry");
    registry = await ProductRegistry.deploy();
    await registry.waitForDeployment();
  });

  it("sets deployer as the manufacturer", async function () {
    expect(await registry.manufacturer()).to.equal(manufacturer.address);
  });

  it("registers a product successfully", async function () {
    await expect(registry.registerProduct(sampleId, "Smart Watch X1", "BATCH-2026-01"))
      .to.emit(registry, "ProductRegistered");

    const p = await registry.getProduct(sampleId);
    expect(p.exists).to.equal(true);
    expect(p.name).to.equal("Smart Watch X1");
    expect(p.batchId).to.equal("BATCH-2026-01");
    expect(p.manufacturer).to.equal(manufacturer.address);
    expect(p.currentOwner).to.equal(manufacturer.address);
    expect(p.status).to.equal(0n); // Status.Manufactured
    expect(p.createdAt).to.be.greaterThan(0n);
  });

  it("reverts on duplicate product registration", async function () {
    await registry.registerProduct(sampleId, "Smart Watch X1", "BATCH-2026-01");
    await expect(
      registry.registerProduct(sampleId, "Smart Watch X1", "BATCH-2026-01")
    ).to.be.revertedWith("Product already registered");
  });

  it("reverts when an unauthorized caller tries to register, transfer, or mark sold", async function () {
    await expect(
      registry.connect(stranger).registerProduct(sampleId, "Fake Item", "BATCH-FAKE")
    ).to.be.revertedWith("Only manufacturer can register");

    await registry.registerProduct(sampleId, "Smart Watch X1", "BATCH-2026-01");

    await expect(
      registry.connect(stranger).transferProduct(sampleId, distributor.address, false)
    ).to.be.revertedWith("Only current owner can transfer");

    await expect(
      registry.connect(stranger).markSold(sampleId)
    ).to.be.revertedWith("Only current owner can mark sold");
  });

  it("completes the full supply-chain lifecycle (Manufactured -> InTransit -> Retail -> Sold)", async function () {
    await registry.registerProduct(sampleId, "Organic Honey", "BATCH-H10");

    // Manufacturer -> Distributor (InTransit)
    await expect(
      registry.connect(manufacturer).transferProduct(sampleId, distributor.address, false)
    ).to.emit(registry, "ProductTransferred");

    let p = await registry.getProduct(sampleId);
    expect(p.currentOwner).to.equal(distributor.address);
    expect(p.status).to.equal(1n); // Status.InTransit

    // Distributor -> Retailer (Retail)
    await expect(
      registry.connect(distributor).transferProduct(sampleId, retailer.address, true)
    ).to.emit(registry, "ProductTransferred");

    p = await registry.getProduct(sampleId);
    expect(p.currentOwner).to.equal(retailer.address);
    expect(p.status).to.equal(2n); // Status.Retail

    // Retailer marks product Sold
    await expect(registry.connect(retailer).markSold(sampleId))
      .to.emit(registry, "ProductSold");

    p = await registry.getProduct(sampleId);
    expect(p.currentOwner).to.equal(retailer.address);
    expect(p.status).to.equal(3n); // Status.Sold
  });

  it("reverts on double sell", async function () {
    await registry.registerProduct(sampleId, "Smart Watch X1", "BATCH-2026-01");
    await registry.transferProduct(sampleId, retailer.address, true);
    await registry.connect(retailer).markSold(sampleId);

    await expect(
      registry.connect(retailer).markSold(sampleId)
    ).to.be.revertedWith("Product already sold");
  });

  it("reverts when transferring after product is sold", async function () {
    await registry.registerProduct(sampleId, "Smart Watch X1", "BATCH-2026-01");
    await registry.transferProduct(sampleId, retailer.address, true);
    await registry.connect(retailer).markSold(sampleId);

    await expect(
      registry.connect(retailer).transferProduct(sampleId, stranger.address, false)
    ).to.be.revertedWith("Product already sold");
  });

  it("returns exists=false for unknown product IDs", async function () {
    const p = await registry.getProduct(unknownId);
    expect(p.exists).to.equal(false);
    expect(p.name).to.equal("");
    expect(p.batchId).to.equal("");
    expect(p.manufacturer).to.equal(ethers.ZeroAddress);
    expect(p.currentOwner).to.equal(ethers.ZeroAddress);
    expect(p.status).to.equal(0n);
    expect(p.createdAt).to.equal(0n);
  });
});
