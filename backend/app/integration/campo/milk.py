"""Adapter: milk production read from the field system's admin_read views.

It returns the same shapes the administration screens already use (MilkProductionRead and
MilkProductionDetailResponse), so the frontend does not change.
"""

import uuid
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.modules.production.schemas import MilkProductionDetailResponse, MilkProductionRead

_PRODUCTION_COLUMNS = """
    id, lot_code, center_id, center_code, center_name, product_id, product_code, product_name,
    unit, production_date, responsible_id, responsible_name, total_liters, published_at,
    author_id, author_name
"""

_LIST_SQL = text(
    f"""
    select {_PRODUCTION_COLUMNS}
    from admin_read.v_produccion_leche
    where state = 'CONFIRMADA' and not voided
      and (cast(:center_code as text) is null or upper(center_code) = upper(:center_code))
    order by production_date desc, published_at desc
    """
)

_GET_SQL = text(
    f"""
    select {_PRODUCTION_COLUMNS}
    from admin_read.v_produccion_leche
    where id = :production_id and state = 'CONFIRMADA' and not voided
    """
)

_DETAIL_SQL = text(
    """
    select animal_id, animal_code, animal_name, liters
    from admin_read.v_produccion_leche_detalle
    where production_id = :production_id
    order by animal_code
    """
)


def _production_payload(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "lot_code": row["lot_code"],
        "production_date": row["production_date"],
        "responsible": row["responsible_name"],
        "responsible_actor": {"id": row["responsible_id"], "full_name": row["responsible_name"]},
        "total_liters": row["total_liters"],
        "registered_by_user_id": row["author_id"],
        "registered_by_user": {"id": row["author_id"], "full_name": row["author_name"]},
        "created_at": row["published_at"],
        "center": {"id": row["center_id"], "code": row["center_code"], "name": row["center_name"]},
        "product": {
            "id": row["product_id"],
            "sku": row["product_code"],
            "name": row["product_name"],
            "unit_of_measure": row["unit"],
        },
    }


def list_milk_productions(session: Session, center_code: str | None) -> list[MilkProductionRead]:
    rows = session.execute(_LIST_SQL, {"center_code": center_code}).mappings().all()
    return [MilkProductionRead.model_validate(_production_payload(dict(row))) for row in rows]


def get_milk_production(
    session: Session, production_id: uuid.UUID
) -> MilkProductionDetailResponse | None:
    row = session.execute(_GET_SQL, {"production_id": production_id}).mappings().first()
    if row is None:
        return None
    payload = _production_payload(dict(row))
    details = session.execute(_DETAIL_SQL, {"production_id": production_id}).mappings().all()
    payload["details"] = [
        {
            "id": detail["animal_id"],
            "animal_reference": detail["animal_name"] or detail["animal_code"],
            "liters": detail["liters"] if detail["liters"] is not None else 0,
            "created_at": row["published_at"],
        }
        for detail in details
    ]
    return MilkProductionDetailResponse.model_validate(payload)
