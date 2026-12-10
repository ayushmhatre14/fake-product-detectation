import hashlib

import pytest
from algopy import arc4
from algopy_testing import algopy_testing_context

from contracts.product_registry import (
    STATUS_IN_TRANSIT,
    STATUS_MANUFACTURED,
    STATUS_RETAIL,
    STATUS_SOLD,
    ProductId,
    ProductRegistry,
)


def make_product_id(label: str) -> ProductId:
    digest = hashlib.sha256(label.encode("utf-8")).digest()
    return ProductId.from_bytes(digest)


def test_create_product_success() -> None:
    with algopy_testing_context() as ctx:
        manufacturer = ctx.default_sender
        ctx.ledger.patch_global_fields(latest_timestamp=1_700_000_000)
        contract = ProductRegistry()
        pid = make_product_id("PROD-ALGO-001")

        contract.create_product(
            pid,
            arc4.String("Smart Watch A1"),
            arc4.String("BATCH-2026-A1"),
        )

        record, exists = contract.get_product(pid)
        assert exists.native is True
        assert record.name.native == "Smart Watch A1"
        assert record.batch_id.native == "BATCH-2026-A1"
        assert record.manufacturer.native == manufacturer
        assert record.owner.native == manufacturer
        assert record.status.as_uint64() == STATUS_MANUFACTURED
        assert record.created_at.as_uint64() == 1_700_000_000


def test_duplicate_create_fails() -> None:
    with algopy_testing_context():
        contract = ProductRegistry()
        pid = make_product_id("PROD-DUP-001")

        contract.create_product(pid, arc4.String("Item 1"), arc4.String("BATCH-1"))
        with pytest.raises(AssertionError, match="Product already registered"):
            contract.create_product(pid, arc4.String("Item 1"), arc4.String("BATCH-1"))


def test_unauthorized_caller_fails() -> None:
    with algopy_testing_context() as ctx:
        stranger = ctx.any.account()
        distributor = ctx.any.account()
        contract = ProductRegistry()
        pid = make_product_id("PROD-AUTH-001")

        # Stranger cannot register
        with ctx.txn.create_group(active_txn_overrides={"sender": stranger}):
            with pytest.raises(AssertionError, match="Only creator can register"):
                contract.create_product(pid, arc4.String("Fake"), arc4.String("BATCH-X"))

        # Creator registers
        contract.create_product(pid, arc4.String("Authentic"), arc4.String("BATCH-OK"))

        # Stranger cannot transfer or mark sold
        with ctx.txn.create_group(active_txn_overrides={"sender": stranger}):
            with pytest.raises(AssertionError, match="Only current owner can transfer"):
                contract.transfer_product(
                    pid, arc4.Address(distributor), arc4.Bool(False)
                )

            with pytest.raises(AssertionError, match="Only current owner can mark sold"):
                contract.mark_sold(pid)


def test_full_lifecycle() -> None:
    with algopy_testing_context() as ctx:
        manufacturer = ctx.default_sender
        distributor = ctx.any.account()
        retailer = ctx.any.account()
        ctx.ledger.patch_global_fields(latest_timestamp=1_700_000_100)

        contract = ProductRegistry()
        pid = make_product_id("PROD-LIFE-001")

        # 1. Manufactured
        contract.create_product(pid, arc4.String("Organic Coffee"), arc4.String("B-09"))
        record, exists = contract.get_product(pid)
        assert exists.native is True
        assert record.status.as_uint64() == STATUS_MANUFACTURED
        assert record.owner.native == manufacturer

        # 2. Manufacturer -> Distributor (InTransit)
        contract.transfer_product(pid, arc4.Address(distributor), arc4.Bool(False))
        record, _ = contract.get_product(pid)
        assert record.status.as_uint64() == STATUS_IN_TRANSIT
        assert record.owner.native == distributor

        # 3. Distributor -> Retailer (Retail)
        with ctx.txn.create_group(active_txn_overrides={"sender": distributor}):
            contract.transfer_product(pid, arc4.Address(retailer), arc4.Bool(True))
        record, _ = contract.get_product(pid)
        assert record.status.as_uint64() == STATUS_RETAIL
        assert record.owner.native == retailer

        # 4. Retailer -> Sold
        with ctx.txn.create_group(active_txn_overrides={"sender": retailer}):
            contract.mark_sold(pid)
        record, _ = contract.get_product(pid)
        assert record.status.as_uint64() == STATUS_SOLD
        assert record.owner.native == retailer


def test_double_sell_fails() -> None:
    with algopy_testing_context() as ctx:
        retailer = ctx.any.account()
        contract = ProductRegistry()
        pid = make_product_id("PROD-DOUBLE-SELL")

        contract.create_product(pid, arc4.String("Sneakers"), arc4.String("BATCH-S1"))
        contract.transfer_product(pid, arc4.Address(retailer), arc4.Bool(True))

        with ctx.txn.create_group(active_txn_overrides={"sender": retailer}):
            contract.mark_sold(pid)
            with pytest.raises(AssertionError, match="Product already sold"):
                contract.mark_sold(pid)


def test_transfer_after_sold_fails() -> None:
    with algopy_testing_context() as ctx:
        retailer = ctx.any.account()
        buyer = ctx.any.account()
        contract = ProductRegistry()
        pid = make_product_id("PROD-XFER-SOLD")

        contract.create_product(pid, arc4.String("Headphones"), arc4.String("BATCH-HP"))
        contract.transfer_product(pid, arc4.Address(retailer), arc4.Bool(True))

        with ctx.txn.create_group(active_txn_overrides={"sender": retailer}):
            contract.mark_sold(pid)
            with pytest.raises(AssertionError, match="Product already sold"):
                contract.transfer_product(pid, arc4.Address(buyer), arc4.Bool(False))


def test_unknown_id_returns_not_found() -> None:
    with algopy_testing_context():
        contract = ProductRegistry()
        unknown_pid = make_product_id("UNKNOWN-999")

        record, exists = contract.get_product(unknown_pid)
        assert exists.native is False
        assert record.name.native == ""
        assert record.batch_id.native == ""
        assert record.status.as_uint64() == 0
        assert record.created_at.as_uint64() == 0
