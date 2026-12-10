// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title ProductRegistry
 * @notice Minimal supply-chain authenticity registry for 32-byte product IDs.
 *         Only the deployer (manufacturer) may register new products, and only
 *         the current owner may transfer or mark a product as sold.
 */
contract ProductRegistry {
    enum Status {
        Manufactured,
        InTransit,
        Retail,
        Sold
    }

    struct Product {
        string name;
        string batchId;
        address manufacturer;
        address currentOwner;
        Status status;
        uint256 createdAt;
        bool exists;
    }

    address public immutable manufacturer;
    mapping(bytes32 => Product) private products;

    event ProductRegistered(
        bytes32 indexed id,
        string name,
        string batchId,
        address indexed manufacturer,
        uint256 createdAt
    );

    event ProductTransferred(
        bytes32 indexed id,
        address indexed from,
        address indexed to,
        Status status,
        uint256 timestamp
    );

    event ProductSold(
        bytes32 indexed id,
        address indexed seller,
        uint256 timestamp
    );

    constructor() {
        manufacturer = msg.sender;
    }

    /**
     * @notice Register a new product unit. Only callable by the manufacturer.
     */
    function registerProduct(
        bytes32 id,
        string calldata name,
        string calldata batchId
    ) external {
        require(msg.sender == manufacturer, "Only manufacturer can register");
        require(id != bytes32(0), "Invalid product ID");
        require(bytes(name).length > 0, "Product name is required");
        require(bytes(batchId).length > 0, "Batch ID is required");
        require(!products[id].exists, "Product already registered");

        products[id] = Product({
            name: name,
            batchId: batchId,
            manufacturer: manufacturer,
            currentOwner: manufacturer,
            status: Status.Manufactured,
            createdAt: block.timestamp,
            exists: true
        });

        emit ProductRegistered(id, name, batchId, manufacturer, block.timestamp);
    }

    /**
     * @notice Transfer ownership to a distributor (InTransit) or retailer (Retail).
     */
    function transferProduct(
        bytes32 id,
        address to,
        bool toRetailer
    ) external {
        Product storage product = products[id];
        require(product.exists, "Product does not exist");
        require(msg.sender == product.currentOwner, "Only current owner can transfer");
        require(product.status != Status.Sold, "Product already sold");
        require(to != address(0), "Invalid recipient address");

        address previousOwner = product.currentOwner;
        product.currentOwner = to;
        product.status = toRetailer ? Status.Retail : Status.InTransit;

        emit ProductTransferred(id, previousOwner, to, product.status, block.timestamp);
    }

    /**
     * @notice Mark a product as sold. Terminal state; prevents further transfers or sales.
     */
    function markSold(bytes32 id) external {
        Product storage product = products[id];
        require(product.exists, "Product does not exist");
        require(msg.sender == product.currentOwner, "Only current owner can mark sold");
        require(product.status != Status.Sold, "Product already sold");

        product.status = Status.Sold;

        emit ProductSold(id, msg.sender, block.timestamp);
    }

    /**
     * @notice Fetch all fields for a product. Returns exists=false for unknown IDs.
     */
    function getProduct(bytes32 id) external view returns (Product memory) {
        return products[id];
    }
}
