"""Adapter: cuyes sales read from the field system's admin_read views (D-32 and D-33).

Field's sale order (reservation, payment, preparation, dispatch and delivery) replaces the legacy
administration request flow. The adapter never exposes PIN, payment evidence or client contact data.
"""

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from .cuyes_inventory import CuyCategory, CuyCenterRead, CuyQuality

SaleState = Literal[
    "SOLICITADO",
    "AJUSTE_PENDIENTE",
    "RESERVADO",
    "PAGADO",
    "EN_PREPARACION",
    "EN_RUTA",
    "EN_PUNTO",
    "ENTREGADO",
    "RECHAZADO",
    "CANCELADO",
    "VENCIDO",
]
SaleMode = Literal["DIRECTO", "PUNTO"]
ReservationState = Literal["IMPAGA", "PAGADA", "VENCIDA", "LIBERADA", "CONSUMIDA"]
LineKind = Literal["UNIDAD", "PESO", "MODULO"]


class CuySaleLineRead(BaseModel):
    id: uuid.UUID
    kind: LineKind
    units: int
    animal_count: int
    category: CuyCategory | None
    quality: CuyQuality | None
    module_name: str | None
    billing_unit: str
    weight_kg: Decimal | None
    unit_price: Decimal
    total: Decimal


class CuySaleRead(BaseModel):
    id: uuid.UUID
    code: str
    state: SaleState
    mode: SaleMode
    center: CuyCenterRead
    point_name: str | None
    client_name: str
    manager_name: str
    driver_name: str | None
    currency: str
    total: Decimal
    approved_total: Decimal | None
    financial_hold: bool
    shortage: bool
    animal_count: int
    created_at: datetime
    updated_at: datetime
    reservation_state: ReservationState | None
    reservation_expires_at: datetime | None
    paid_amount: Decimal | None
    payment_method: str | None
    paid_at: datetime | None
    dispatched_at: datetime | None
    picked_up_at: datetime | None
    arrived_at: datetime | None
    delivered_at: datetime | None
    version: int


class CuySaleDetailRead(CuySaleRead):
    lines: list[CuySaleLineRead]


_SALE_COLUMNS = """
    id, code, state, mode, center_id, center_code, center_name, point_name, client_name,
    manager_name, driver_name, currency, total, approved_total, financial_hold, shortage,
    animal_count, created_at, updated_at, reservation_state, reservation_expires_at, paid_amount,
    payment_method, paid_at, dispatched_at, picked_up_at, arrived_at, delivered_at, version
"""

_LIST_SQL = text(
    f"""
    select {_SALE_COLUMNS}
    from admin_read.v_cuyes_ventas
    where (cast(:center_code as text) is null or upper(center_code) = upper(:center_code))
    order by created_at desc, code desc
    """
)

_GET_SQL = text(
    f"""
    select {_SALE_COLUMNS}
    from admin_read.v_cuyes_ventas
    where id = :sale_id
    """
)

_LINES_SQL = text(
    """
    select id, kind, units, animal_count, category, quality, module_name, billing_unit,
           weight_kg, unit_price, total
    from admin_read.v_cuyes_ventas_lineas
    where order_id = :sale_id
    order by total desc, id
    """
)


def _sale_payload(row: dict) -> dict:
    return {
        **row,
        "center": {
            "id": row["center_id"],
            "code": row["center_code"],
            "name": row["center_name"],
        },
    }


def list_cuy_sales(session: Session, center_code: str | None) -> list[CuySaleRead]:
    rows = session.execute(_LIST_SQL, {"center_code": center_code}).mappings().all()
    return [CuySaleRead.model_validate(_sale_payload(dict(row))) for row in rows]


def get_cuy_sale(session: Session, sale_id: uuid.UUID) -> CuySaleDetailRead | None:
    row = session.execute(_GET_SQL, {"sale_id": sale_id}).mappings().first()
    if row is None:
        return None
    lines = session.execute(_LINES_SQL, {"sale_id": sale_id}).mappings().all()
    payload = _sale_payload(dict(row))
    payload["lines"] = [
        {**line, "category": line["category"] or None, "quality": line["quality"] or None}
        for line in lines
    ]
    return CuySaleDetailRead.model_validate(payload)
