"""Adapter: milk deliveries and receptions read from the field system's admin_read views.

A field delivery (traslado) becomes the DispatchRead shape the administration screens already use:

    PENDIENTE_RECOGIDA -> PENDING      EN_CAMINO -> IN_TRANSIT      RECIBIDO -> COMPLETED

Cancelled deliveries are not shown: administration has no cancelled state. Every field delivery
has a driver, so the delivery mode is always DRIVER. While there is no reception the reception is
None, never a zero difference.
"""

import uuid
from decimal import Decimal
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.modules.logistics.schemas import DispatchRead

_STATUS = {
    "PENDIENTE_RECOGIDA": "PENDING",
    "EN_CAMINO": "IN_TRANSIT",
    "RECIBIDO": "COMPLETED",
}

_COLUMNS = """
    id, code, state, published_at, origin_id, origin_code, origin_name, destination_name,
    emitter_id, emitter_name, driver_id, driver_name, sent_quantity, lot_codes,
    picked_up_at, picked_up_by_id, picked_up_by_name,
    received_at, received_by_id, received_by_name, received_quantity, difference,
    received_conformity_id, received_registered_at,
    product_id, product_code, product_name, unit, production_id
"""

_FILTER = """
    state in ('PENDIENTE_RECOGIDA', 'EN_CAMINO', 'RECIBIDO')
    and (cast(:center_code as text) is null or upper(origin_code) = upper(:center_code))
"""

_LIST_SQL = text(
    f"select {_COLUMNS} from admin_read.v_entregas where {_FILTER} "
    "order by published_at desc, code"
)
_RECEPTIONS_SQL = text(
    f"select {_COLUMNS} from admin_read.v_entregas where {_FILTER} "
    "and state in ('EN_CAMINO', 'RECIBIDO') order by published_at desc, code"
)
_GET_SQL = text(
    f"select {_COLUMNS} from admin_read.v_entregas "
    "where id = :dispatch_id and state in ('PENDIENTE_RECOGIDA', 'EN_CAMINO', 'RECIBIDO')"
)


def _reception(row: dict[str, Any]) -> dict[str, Any] | None:
    if row["received_quantity"] is None:
        return None
    difference = Decimal(row["difference"])
    return {
        "id": row["received_conformity_id"],
        "dispatched_quantity": row["sent_quantity"],
        "received_quantity": row["received_quantity"],
        "difference": difference,
        "status": "CONFORMING" if difference == 0 else "WITH_DIFFERENCE",
        "observation": None,
        "received_by_user": {"id": row["received_by_id"], "full_name": row["received_by_name"]},
        "received_at": row["received_at"],
        "created_at": row["received_registered_at"] or row["received_at"],
    }


def _dispatch_payload(row: dict[str, Any]) -> dict[str, Any]:
    picked_up = row["picked_up_at"] is not None
    return {
        "id": row["id"],
        "dispatch_code": row["code"],
        "source_type": "MILK_PRODUCTION",
        "source_code": row["lot_codes"],
        "milk_production_id": row["production_id"],
        "guinea_pig_request_id": None,
        "center": {
            "id": row["origin_id"],
            "code": row["origin_code"],
            "name": row["origin_name"],
        },
        "product": {
            "id": row["product_id"],
            "sku": row["product_code"],
            "name": row["product_name"],
            "unit_of_measure": row["unit"],
        },
        "quantity": row["sent_quantity"],
        "unit_of_measure": row["unit"],
        "destination": row["destination_name"],
        "delivery_mode": "DRIVER",
        "driver_actor": {"id": row["driver_id"], "full_name": row["driver_name"]},
        "status": _STATUS[row["state"]],
        "created_by_user": {"id": row["emitter_id"], "full_name": row["emitter_name"]},
        "dispatched_by_user": (
            {"id": row["picked_up_by_id"], "full_name": row["picked_up_by_name"]}
            if picked_up
            else None
        ),
        "dispatched_at": row["picked_up_at"],
        "created_at": row["published_at"],
        "reception": _reception(row),
    }


def _to_dispatches(rows) -> list[DispatchRead]:
    return [DispatchRead.model_validate(_dispatch_payload(dict(row))) for row in rows]


def list_dispatches(session: Session, center_code: str | None) -> list[DispatchRead]:
    rows = session.execute(_LIST_SQL, {"center_code": center_code}).mappings().all()
    return _to_dispatches(rows)


def list_receptions(session: Session, center_code: str | None) -> list[DispatchRead]:
    rows = session.execute(_RECEPTIONS_SQL, {"center_code": center_code}).mappings().all()
    return _to_dispatches(rows)


def get_dispatch(session: Session, dispatch_id: uuid.UUID) -> DispatchRead | None:
    row = session.execute(_GET_SQL, {"dispatch_id": dispatch_id}).mappings().first()
    return DispatchRead.model_validate(_dispatch_payload(dict(row))) if row else None
