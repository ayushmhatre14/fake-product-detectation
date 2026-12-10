"""Deploy ProductRegistry ARC-4 contract to Algorand TestNet (or LocalNet) and fund box MBR."""

import base64
import json
import os
from datetime import datetime, timezone
from pathlib import Path

from algosdk import account, logic, mnemonic
from algosdk.transaction import (
    ApplicationCreateTxn,
    OnComplete,
    PaymentTxn,
    StateSchema,
    wait_for_confirmation,
)
from algosdk.v2client import algod
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent
ARTIFACTS_DIR = ROOT_DIR / "contracts" / "artifacts"
DEPLOYMENTS_DIR = ROOT_DIR / "deployments"


def compile_teal(client: algod.AlgodClient, teal_source: str) -> bytes:
    response = client.compile(teal_source)
    return base64.b64decode(response["result"])


def main() -> None:
    load_dotenv(ROOT_DIR / ".env")

    algod_url = os.getenv("ALGO_NODE_URL", "https://testnet-api.algonode.cloud")
    algod_token = os.getenv("ALGO_NODE_TOKEN", "")
    creator_mnemonic = os.getenv("ALGO_MANUFACTURER_MNEMONIC", "").strip()
    fund_microalgos = int(os.getenv("ALGO_APP_FUND_MICROALGOS", "2000000"))

    if not creator_mnemonic:
        raise SystemExit(
            "Missing ALGO_MANUFACTURER_MNEMONIC in algorand/.env.\n"
            "Generate an account or paste a 25-word mnemonic and fund it at:\n"
            "  https://bank.testnet.algorand.network/"
        )

    approval_path = ARTIFACTS_DIR / "ProductRegistry.approval.teal"
    clear_path = ARTIFACTS_DIR / "ProductRegistry.clear.teal"
    arc32_path = ARTIFACTS_DIR / "ProductRegistry.arc32.json"

    if not approval_path.exists() or not clear_path.exists() or not arc32_path.exists():
        raise SystemExit(
            "Compiled artifacts not found. Run puyapy first:\n"
            "  puyapy contracts/product_registry.py --out-dir artifacts --output-arc32 --output-arc56 --output-teal"
        )

    private_key = mnemonic.to_private_key(creator_mnemonic)
    creator_address = account.address_from_private_key(private_key)

    headers = {"X-Algo-API-Token": algod_token} if algod_token else {}
    client = algod.AlgodClient(algod_token, algod_url, headers=headers)

    print(f"Connecting to Algorand node: {algod_url}")
    print(f"Deployer (manufacturer) address: {creator_address}")

    acct_info = client.account_info(creator_address)
    balance = acct_info.get("amount", 0)
    print(f"Deployer balance: {balance / 1_000_000:.6f} ALGO")
    if balance < fund_microalgos + 200_000:
        raise SystemExit(
            f"Insufficient balance ({balance} microAlgos). Need at least "
            f"{(fund_microalgos + 200_000) / 1_000_000:.2f} ALGO.\n"
            "Fund your TestNet account via: https://bank.testnet.algorand.network/"
        )

    approval_program = compile_teal(client, approval_path.read_text(encoding="utf-8"))
    clear_program = compile_teal(client, clear_path.read_text(encoding="utf-8"))
    arc32 = json.loads(arc32_path.read_text(encoding="utf-8"))

    global_schema = StateSchema(num_uints=0, num_byte_slices=0)
    local_schema = StateSchema(num_uints=0, num_byte_slices=0)

    params = client.suggested_params()
    create_txn = ApplicationCreateTxn(
        sender=creator_address,
        sp=params,
        on_complete=OnComplete.NoOpOC,
        approval_program=approval_program,
        clear_program=clear_program,
        global_schema=global_schema,
        local_schema=local_schema,
    )
    signed_create = create_txn.sign(private_key)
    tx_id = client.send_transaction(signed_create)
    print(f"Submitted create tx: {tx_id}")
    confirmed = wait_for_confirmation(client, tx_id, 8)
    app_id = confirmed["application-index"]
    app_address = logic.get_application_address(app_id)
    print(f"ProductRegistry deployed! App ID: {app_id}, App Address: {app_address}")

    # Fund the application account for Box Storage Minimum Balance Requirement (MBR).
    # Base MBR = 0.1 ALGO; each box costs 0.0025 + 0.0004 * (key_bytes + value_bytes) ALGO.
    params = client.suggested_params()
    fund_txn = PaymentTxn(
        sender=creator_address,
        sp=params,
        receiver=app_address,
        amt=fund_microalgos,
    )
    signed_fund = fund_txn.sign(private_key)
    fund_tx_id = client.send_transaction(signed_fund)
    wait_for_confirmation(client, fund_tx_id, 8)
    print(f"Funded app account with {fund_microalgos / 1_000_000:.3f} ALGO (tx: {fund_tx_id})")

    network_name = "localnet" if "localhost" in algod_url or "127.0.0.1" in algod_url else "testnet"
    deployment_data = {
        "contractName": "ProductRegistry",
        "appId": app_id,
        "appAddress": app_address,
        "creator": creator_address,
        "network": network_name,
        "algodUrl": algod_url,
        "deployedAt": datetime.now(timezone.utc).isoformat(),
        "abi": arc32["contract"],
    }

    DEPLOYMENTS_DIR.mkdir(parents=True, exist_ok=True)
    out_file = DEPLOYMENTS_DIR / "ProductRegistry.json"
    out_file.write_text(json.dumps(deployment_data, indent=2), encoding="utf-8")
    print(f"Saved deployment info & ABI to: {out_file}")


if __name__ == "__main__":
    main()
