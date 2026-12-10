# Fake Product Detection using Blockchain (Ethereum + Algorand)

A minimal, full-stack anti-counterfeit supply-chain verification system built on **both Ethereum (Solidity)** and **Algorand (Algorand Python ARC-4)**. Each product unit receives a unique 32-byte ID encoded as a QR code, tracks ownership across `Manufactured -> InTransit -> Retail -> Sold`, and uses deterministic rule-based checks (no AI/ML) to detect copied QR codes after sale or suspiciously high scan counts before sale.

---

## Architecture Diagram

```
+-----------------------+       QR Scan / UI       +------------------------------+
|  React + Vite Client  | -----------------------> |   Express API + JWT Auth     |
|  (Tailwind, Recharts, | <----------------------- |   (CORS, Helmet, Rate Limit) |
|   html5-qrcode)       |      JSON + QR DataURL   +--------------+---------------+
+-----------------------+                                         |
                                              +-------------------+-------------------+
                                              |                                       |
                                              v                                       v
                                   +--------------------+                 +------------------------+
                                   | MongoDB (Mongoose) |                 | Chain Adapter Factory  |
                                   | - Users & Roles    |                 +-----------+------------+
                                   | - Products & QR    |                             |
                                   | - JourneySteps     |               +-------------+-------------+
                                   | - ScanLogs         |               |                           |
                                   | - Reports          |               v                           v
                                   +--------------------+   +-----------------------+   +-----------------------+
                                                            |  ethereumAdapter.js   |   |  algorandAdapter.js   |
                                                            |  (ethers v6)          |   |  (algosdk v3)         |
                                                            +-----------+-----------+   +-----------+-----------+
                                                                        |                           |
                                                                        v                           v
                                                            +-----------------------+   +-----------------------+
                                                            | ProductRegistry.sol   |   | ProductRegistry (ARC4)|
                                                            | Hardhat Local /       |   | Algorand BoxMap       |
                                                            | Sepolia               |   | TestNet / LocalNet    |
                                                            +-----------------------+   +-----------------------+
```

---

## Prerequisites

- **Node.js** v20+ and **npm**
- **Python 3.12+** (with `uv` or `venv`) for Algorand Python (`algopy` / `puyapy`)
- **MongoDB** (local `mongod` or free MongoDB Atlas cluster URI)
- **Algorand TestNet Dispenser** (for TestNet ALGOs): https://bank.testnet.algorand.network/

---

## Step-by-Step Setup

### 1. MongoDB
Start a local MongoDB instance on `mongodb://127.0.0.1:27017` or create a free MongoDB Atlas database and copy its connection string for `MONGODB_URI`.

### 2. Ethereum (Hardhat Local Node + Contract Deploy)
```powershell
cd ethereum
npm install
npx hardhat test
```
Start the local Hardhat node in a dedicated terminal:
```powershell
cd ethereum
npx hardhat node
```
In a second terminal, deploy `ProductRegistry.sol` to the local node (writes address & ABI to `ethereum/deployments/ProductRegistry.json`):
```powershell
cd ethereum
npx hardhat run scripts/deploy.js --network localhost
```
*(The first three Hardhat test accounts are already pre-filled in `backend/.env.example` as Manufacturer, Distributor, and Retailer.)*

### 3. Algorand (Tests, Compile, Fund TestNet Accounts, Deploy)
```powershell
cd algorand
# Using uv (recommended) or python -m venv .venv
uv venv --python 3.12
uv sync

# Activate venv, compile ARC-4 contract, and run unit tests
.\.venv\Scripts\Activate.ps1
puyapy contracts/product_registry.py --out-dir artifacts --output-arc32 --output-arc56 --output-teal
pytest -v
```
Generate 3 demo Algorand accounts (Manufacturer, Distributor, Retailer):
```powershell
.\.venv\Scripts\python.exe scripts/generate_accounts.py
```
1. Open the Algorand TestNet Dispenser: **https://bank.testnet.algorand.network/**
2. Fund **all three** printed addresses (Manufacturer needs at least ~2.5 ALGO to deploy and fund the contract's Box Storage MBR).
3. Copy `algorand/.env.example` to `algorand/.env` and paste `ALGO_MANUFACTURER_MNEMONIC`.
4. Deploy to Algorand TestNet (creates the app, funds it with 2 ALGO for Box MBR, and saves `appId` + ABI to `algorand/deployments/ProductRegistry.json`):
```powershell
.\.venv\Scripts\python.exe scripts/deploy_testnet.py
```

### 4. Backend (Express API)
```powershell
cd backend
npm install
copy .env.example .env
# Edit backend/.env with your MONGODB_URI and ALGO_*_MNEMONIC values
npm test
npm run seed   # Optional: creates demo users, sample products, scans & reports
npm start
```

### 5. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run build   # Optional production check
npm run dev
```
Open **http://localhost:5173** in your browser.

---

## Environment Variables (`backend/.env`)

| Variable | Description | Default / Example |
|---|---|---|
| `PORT` | Express server port | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/fake-product-detection` |
| `JWT_SECRET` | Secret used to sign JWT tokens | `change-this-super-secret-jwt-key` |
| `FRONTEND_URL` | Base URL embedded in generated QR codes | `http://localhost:5173` |
| `SCAN_LIMIT` | Max pre-sale scans before flagging `SUSPICIOUS` | `10` |
| `ETH_RPC_URL` | Ethereum JSON-RPC endpoint | `http://127.0.0.1:8545` |
| `ETH_CONTRACT_ADDRESS` | Optional override for deployed contract address | *(reads `ethereum/deployments/ProductRegistry.json`)* |
| `ETH_MANUFACTURER_KEY` | Private key for Manufacturer signer | Hardhat account `#0` |
| `ETH_DISTRIBUTOR_KEY` | Private key for Distributor signer | Hardhat account `#1` |
| `ETH_RETAILER_KEY` | Private key for Retailer signer | Hardhat account `#2` |
| `ETH_EXPLORER_TX_BASE` | Block explorer tx prefix (blank for local Hardhat) | `https://sepolia.etherscan.io/tx/` |
| `ALGO_NODE_URL` | Algod REST endpoint | `https://testnet-api.algonode.cloud` |
| `ALGO_NODE_TOKEN` | Algod API token (blank for AlgoNode) | `""` |
| `ALGO_APP_ID` | Optional override for Algorand App ID | *(reads `algorand/deployments/ProductRegistry.json`)* |
| `ALGO_MANUFACTURER_MNEMONIC` | 25-word mnemonic for Manufacturer (creator) | *(25 words)* |
| `ALGO_DISTRIBUTOR_MNEMONIC` | 25-word mnemonic for Distributor | *(25 words)* |
| `ALGO_RETAILER_MNEMONIC` | 25-word mnemonic for Retailer | *(25 words)* |
| `ALGO_EXPLORER_TX_BASE` | Algorand explorer tx prefix | `https://lora.algokit.io/testnet/transaction/` |

---

## API Endpoints

| Method | Path | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Service health check |
| `POST` | `/api/auth/register` | Public | Register user (`admin`, `manufacturer`, `distributor`, `retailer`) |
| `POST` | `/api/auth/login` | Public | Authenticate and receive JWT |
| `GET` | `/api/products` | Authenticated | List registered products |
| `GET` | `/api/products/:id` | Authenticated | Get product details + journey steps |
| `POST` | `/api/products` | `manufacturer` | Generate 32-byte ID, register on selected chain, generate QR |
| `POST` | `/api/products/:id/transfer` | `manufacturer` / `distributor` | Transfer custody (`InTransit` or `Retail`) |
| `POST` | `/api/products/:id/sold` | `retailer` | Mark unit as `Sold` on-chain |
| `GET` | `/api/verify/:id` | Public (rate-limited) | Verify product on-chain + evaluate rules + log scan |
| `POST` | `/api/reports` | Public (rate-limited) | Submit suspicious product report |
| `GET` | `/api/admin/stats` | `admin` | Totals and scans-per-day aggregation |
| `GET` | `/api/admin/scans` | `admin` | List `SUSPICIOUS` / `ALREADY_SOLD` scans and reports |
| `POST` | `/api/admin/products/:id/flag` | `admin` | Flag or unflag a product in MongoDB |

---

## Verification Rules (Evaluated In Strict Order)

1. **Not found on chain** -> `NOT_FOUND`
2. **Flagged by admin** -> `SUSPICIOUS`
3. **Status is `Sold`**:
   - First scan after sale (`postSaleScanCount === 0`) -> increment `postSaleScanCount`, return `GENUINE` (`"Verified: first scan after sale"`)
   - Repeat scan after sale (`postSaleScanCount > 0`) -> increment `postSaleScanCount`, return `ALREADY_SOLD` (`"This code was already verified after sale; it may have been copied"`)
4. **Status is not `Sold`**:
   - Increment `scanCount`
   - If `scanCount > SCAN_LIMIT` (default `10`) -> `SUSPICIOUS` (`"Unusually many scans for an unsold product"`)
   - Otherwise -> `GENUINE`

---

## 5-Step Demo Script

1. **Register on Ethereum and Algorand**: Log in as `manufacturer@demo.local` (`password123`), register one product on **Ethereum** and one on **Algorand**, and download/view each QR code.
2. **Move through the supply chain**: Log in as `manufacturer` -> transfer each product to `distributor` (`InTransit`). Log in as `distributor` -> transfer to `retailer` (`Retail`).
3. **Genuine pre-sale scan**: Open `/verify/<id>` for an unsold unit -> shows green **GENUINE** badge with the full timeline.
4. **Sell & test copied-QR detection**: Log in as `retailer` -> click **Mark as Sold**. Scan `/verify/<id>` once -> green **GENUINE** (`"Verified: first scan after sale"`). Refresh / scan again -> amber **ALREADY_SOLD** (`"This code was already verified after sale; it may have been copied"`).
5. **Trigger scan-limit anomaly**: Scan an unsold product more than `SCAN_LIMIT` (10) times -> red **SUSPICIOUS** (`"Unusually many scans for an unsold product"`), then inspect `/admin` as `admin@demo.local` to see the Recharts daily bar chart, suspicious scan table, Flag toggle, and customer reports.

---

## Limitations

- **Digital record vs. physical item**: The blockchain proves that a 32-byte ID was issued and moved by authorized keys; it cannot physically verify that the item inside a box wasn't swapped for a counterfeit.
- **First-scan race on cloned QRs**: If a counterfeiter makes an exact copy of a valid QR code and scans or sells the counterfeit unit *before* the real buyer scans theirs, the clone passes the first post-sale scan and the legitimate buyer sees `ALREADY_SOLD`.
- **Custodial demo signing**: To keep the college demo simple, the backend signs all Ethereum and Algorand transactions using role keys/mnemonics from `.env`. A production system would require each supply-chain actor to sign with their own wallet (e.g., MetaMask / Pera Wallet).
- **QR label security**: Plain printed QR codes are trivial to photograph and duplicate; production anti-counterfeit systems pair on-chain IDs with tamper-evident seals, NFC tags, or scratch-off verification codes.
