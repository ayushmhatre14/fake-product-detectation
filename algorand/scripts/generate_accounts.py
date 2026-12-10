"""Helper to generate 3 demo Algorand accounts (manufacturer, distributor, retailer)."""

from algosdk import account, mnemonic


def main() -> None:
    roles = ["MANUFACTURER", "DISTRIBUTOR", "RETAILER"]
    print("=== Algorand Demo Accounts ===")
    print("Fund each address on TestNet using: https://bank.testnet.algorand.network/\n")
    for role in roles:
        private_key, address = account.generate_account()
        words = mnemonic.from_private_key(private_key)
        print(f"# {role} Address: {address}")
        print(f'ALGO_{role}_MNEMONIC="{words}"\n')


if __name__ == "__main__":
    main()
