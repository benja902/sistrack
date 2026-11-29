"""Add guinea pig production and the production entry movement.

Inventory movements gain the PRODUCTION type (positive quantity, decision D-04) and
guinea pig productions are stored per center and category (decision D-05).

Revision ID: 20261128_0010
Revises: 20261002_0009
Create Date: 2026-11-28
"""

from collections.abc import Sequence
from typing import Union

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "20261128_0010"
down_revision: Union[str, Sequence[str], None] = "20261002_0009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

CATEGORY_CHECK = (
    "category IN ('Adultos / reproductores H', 'Adultos / reproductores M', "
    "'Lactantes', 'Destete H', 'Destete M', 'Juvenil H', 'Juvenil M')"
)


def upgrade() -> None:
    op.drop_constraint("ck_inventory_movements_valid_type", "inventory_movements", type_="check")
    op.drop_constraint(
        "ck_inventory_movements_quantity_negative", "inventory_movements", type_="check"
    )
    op.create_check_constraint(
        "ck_inventory_movements_valid_type",
        "inventory_movements",
        "movement_type IN ('SALE', 'MORTALITY', 'PRODUCTION')",
    )
    op.create_check_constraint(
        "ck_inventory_movements_quantity_sign",
        "inventory_movements",
        "(movement_type = 'PRODUCTION' AND quantity > 0) "
        "OR (movement_type <> 'PRODUCTION' AND quantity < 0)",
    )

    op.create_table(
        "guinea_pig_productions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("production_code", sa.String(length=30), nullable=False),
        sa.Column("center_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("product_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("production_date", sa.Date(), nullable=False),
        sa.Column("category", sa.String(length=50), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("responsible", sa.String(length=150), nullable=False),
        sa.Column("responsible_actor_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("registered_by_user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("inventory_movement_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("quantity > 0", name="ck_guinea_pig_productions_quantity_positive"),
        sa.CheckConstraint(CATEGORY_CHECK, name="ck_guinea_pig_productions_valid_category"),
        sa.ForeignKeyConstraint(["center_id"], ["centers.id"]),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"]),
        sa.ForeignKeyConstraint(["responsible_actor_id"], ["operational_actors.id"]),
        sa.ForeignKeyConstraint(["registered_by_user_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["inventory_movement_id"], ["inventory_movements.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("production_code", name="uq_guinea_pig_productions_code"),
        sa.UniqueConstraint(
            "inventory_movement_id", name="uq_guinea_pig_productions_inventory_movement"
        ),
    )
    op.create_index(
        "ix_guinea_pig_productions_center_id", "guinea_pig_productions", ["center_id"]
    )
    op.create_index(
        "ix_guinea_pig_productions_production_date", "guinea_pig_productions", ["production_date"]
    )
    op.create_index("ix_guinea_pig_productions_category", "guinea_pig_productions", ["category"])
    op.create_index(
        "ix_guinea_pig_productions_responsible_actor_id",
        "guinea_pig_productions",
        ["responsible_actor_id"],
    )


def downgrade() -> None:
    # Production entries cannot exist without the PRODUCTION type, so they are removed first.
    op.drop_table("guinea_pig_productions")
    op.execute("DELETE FROM inventory_movements WHERE movement_type = 'PRODUCTION'")
    op.drop_constraint("ck_inventory_movements_quantity_sign", "inventory_movements", type_="check")
    op.drop_constraint("ck_inventory_movements_valid_type", "inventory_movements", type_="check")
    op.create_check_constraint(
        "ck_inventory_movements_valid_type",
        "inventory_movements",
        "movement_type IN ('SALE', 'MORTALITY')",
    )
    op.create_check_constraint(
        "ck_inventory_movements_quantity_negative", "inventory_movements", "quantity < 0"
    )
