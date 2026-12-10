# Algorand Smart Contract (`ProductRegistry`)

ARC-4 smart contract written in Algorand Python (`algopy`) using Box Storage (`BoxMap`) keyed by each 32-byte product ID.

## 1. Run Unit Tests & Compile

```powershell
cd algorand
.\.venv\Scripts\Activate.ps1
pytest -v
puyapy contracts/product_registry.py --out-dir artifacts --output-arc32 --output-arc56 --output-teal
```

## 2. Generate & Fund TestNet Accounts (Dispenser)

1. Generate 3 demo accounts (Manufacturer, Distributor, Retailer):
   ```powershell
   .\.venv\Scripts\python.exe scripts/generate_accounts.py
   ```
2. Copy the printed `ALGO_MANUFACTURER_MNEMONIC` into `algorand/.env` (see `.env.example`).
3. Open the official Algorand TestNet Dispenser:
   - **Dispenser URL:** https://bank.testnet.algorand.network/ (or https://lora.algokit.io/testnet/fund)
4. Paste **each** of the 3 generated addresses into the dispenser to receive 10 TestNet ALGO per account (Manufacturer needs at least ~2.5 ALGO to deploy and fund the contract's box-storage MBR).

## 3. Deploy to Algorand TestNet

```powershell
.\.venv\Scripts\python.exe scripts/deploy_testnet.py
```

This script:
1. Compiles and deploys `ProductRegistry` using `ALGO_MANUFACTURER_MNEMONIC`.
2. Sends `2 ALGO` (`2000000` microAlgos) to the application escrow account to cover Box Storage Minimum Balance Requirement (MBR).
3. Saves `{ appId, appAddress, creator, network, algodUrl, abi }` to `algorand/deployments/ProductRegistry.json` for the backend.
