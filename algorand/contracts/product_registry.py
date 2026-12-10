import typing

from algopy import (
    ARC4Contract,
    BoxMap,
    Global,
    Txn,
    arc4,
    op,
)

# 32-byte product identifier matching Ethereum's bytes32
ProductId: typing.TypeAlias = arc4.StaticArray[arc4.Byte, typing.Literal[32]]

STATUS_MANUFACTURED = 0
STATUS_IN_TRANSIT = 1
STATUS_RETAIL = 2
STATUS_SOLD = 3


class ProductRecord(arc4.Struct):
    name: arc4.String
    batch_id: arc4.String
    manufacturer: arc4.Address
    owner: arc4.Address
    status: arc4.UInt8
    created_at: arc4.UInt64


class ProductRegistered(arc4.Struct):
    id: ProductId
    name: arc4.String
    batch_id: arc4.String
    manufacturer: arc4.Address
    created_at: arc4.UInt64


class ProductTransferred(arc4.Struct):
    id: ProductId
    from_addr: arc4.Address
    to_addr: arc4.Address
    status: arc4.UInt8
    timestamp: arc4.UInt64


class ProductSold(arc4.Struct):
    id: ProductId
    seller: arc4.Address
    timestamp: arc4.UInt64


class ProductRegistry(ARC4Contract):
    """ARC-4 supply-chain registry storing each 32-byte product ID in box storage."""

    def __init__(self) -> None:
        # Empty key_prefix so each box name is the raw 32-byte product ID.
        self.products = BoxMap(ProductId, ProductRecord, key_prefix=b"")

    @arc4.abimethod
    def create_product(
        self,
        id: ProductId,
        name: arc4.String,
        batch_id: arc4.String,
    ) -> None:
        assert Txn.sender == Global.creator_address, "Only creator can register"
        assert id.bytes != op.bzero(32), "Invalid product ID"
        # ARC-4 String encodes a 2-byte big-endian length prefix before UTF-8 bytes.
        assert name.bytes != op.bzero(2), "Product name is required"
        assert batch_id.bytes != op.bzero(2), "Batch ID is required"
        assert id not in self.products, "Product already registered"

        creator_addr = arc4.Address(Global.creator_address)
        created_at = arc4.UInt64(Global.latest_timestamp)

        self.products[id] = ProductRecord(
            name=name,
            batch_id=batch_id,
            manufacturer=creator_addr,
            owner=creator_addr,
            status=arc4.UInt8(STATUS_MANUFACTURED),
            created_at=created_at,
        )

        arc4.emit(
            ProductRegistered(
                id=id,
                name=name,
                batch_id=batch_id,
                manufacturer=creator_addr,
                created_at=created_at,
            )
        )

    @arc4.abimethod
    def transfer_product(
        self,
        id: ProductId,
        new_owner: arc4.Address,
        to_retailer: arc4.Bool,
    ) -> None:
        assert id in self.products, "Product does not exist"
        product = self.products[id].copy()

        assert Txn.sender == product.owner.native, "Only current owner can transfer"
        assert product.status.as_uint64() != STATUS_SOLD, "Product already sold"
        assert new_owner.native != Global.zero_address, "Invalid recipient address"

        previous_owner = product.owner
        new_status = arc4.UInt8(STATUS_RETAIL if to_retailer.native else STATUS_IN_TRANSIT)

        self.products[id] = ProductRecord(
            name=product.name,
            batch_id=product.batch_id,
            manufacturer=product.manufacturer,
            owner=new_owner,
            status=new_status,
            created_at=product.created_at,
        )

        arc4.emit(
            ProductTransferred(
                id=id,
                from_addr=previous_owner,
                to_addr=new_owner,
                status=new_status,
                timestamp=arc4.UInt64(Global.latest_timestamp),
            )
        )

    @arc4.abimethod
    def mark_sold(self, id: ProductId) -> None:
        assert id in self.products, "Product does not exist"
        product = self.products[id].copy()

        assert Txn.sender == product.owner.native, "Only current owner can mark sold"
        assert product.status.as_uint64() != STATUS_SOLD, "Product already sold"

        self.products[id] = ProductRecord(
            name=product.name,
            batch_id=product.batch_id,
            manufacturer=product.manufacturer,
            owner=product.owner,
            status=arc4.UInt8(STATUS_SOLD),
            created_at=product.created_at,
        )

        arc4.emit(
            ProductSold(
                id=id,
                seller=product.owner,
                timestamp=arc4.UInt64(Global.latest_timestamp),
            )
        )

    @arc4.abimethod(readonly=True)
    def get_product(self, id: ProductId) -> tuple[ProductRecord, arc4.Bool]:
        if id not in self.products:
            empty = ProductRecord(
                name=arc4.String(""),
                batch_id=arc4.String(""),
                manufacturer=arc4.Address(Global.zero_address),
                owner=arc4.Address(Global.zero_address),
                status=arc4.UInt8(0),
                created_at=arc4.UInt64(0),
            )
            return empty.copy(), arc4.Bool(False)

        return self.products[id].copy(), arc4.Bool(True)
