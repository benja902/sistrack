"""Adapter: cuyes inventory read from the field system's admin_read views (D-32 and D-33).

Field classifies cuyes by category (MACHO, HEMBRA, LACTANTE), quality (A, B, C, SIN_CLASIFICAR)
and the purpose of the pen. Those do not map onto the seven legacy administration categories,
so this adapter returns its own response shapes and the screens are read-only.
"""

import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

CuyCategory = Literal["MACHO", "HEMBRA", "LACTANTE"]
CuyQuality = Literal["A", "B", "C", "SIN_CLASIFICAR"]
CuyPurpose = Literal["MATERNIDAD", "RECRIA_MACHOS", "RECRIA_HEMBRAS", "ACABADO", "ENFERMERIA"]

# Movement kinds written by the field system (apps/cuyes/services.py, without CUY_).
MOVEMENT_KIND_LABELS = {
    "OPEN": "Apertura de inventario",
    "BIRTH": "Nacimiento",
    "WEAN": "Destete",
    "DEATH": "Mortalidad",
    "MOVE": "Traslado interno",
    "DISPATCH": "Despacho",
    "RECEIVE": "Recepción",
    "RECLASS": "Reclasificación",
    "COUNT": "Ajuste por conteo",
    "REVIEW": "Revisión administrativa",
    "REDIRECT": "Redirección",
    "COMPENSATE": "Compensación",
    "SALE": "Salida por venta",
}


class CuyCenterRead(BaseModel):
    id: uuid.UUID
    code: str
    name: str


class CuyBalanceRead(BaseModel):
    id: uuid.UUID
    center: CuyCenterRead
    shed_code: str
    shed_name: str
    pen_id: uuid.UUID
    pen_code: str
    pen_purpose: CuyPurpose
    lot_id: uuid.UUID
    lot_provenance: str
    category: CuyCategory
    quality: CuyQuality
    quantity: int


class CuyKardexRead(BaseModel):
    id: uuid.UUID
    movement_id: uuid.UUID
    center: CuyCenterRead
    movement_date: date
    registered_at: datetime
    kind: str
    kind_label: str
    reason: str
    actor_name: str
    shed_code: str
    pen_code: str
    pen_purpose: CuyPurpose
    lot_id: uuid.UUID
    lot_provenance: str
    category: CuyCategory
    quality: CuyQuality
    delta: int
    balance_after: int
    compensates_movement_id: uuid.UUID | None


_BALANCES_SQL = text(
    """
    select id, center_id, center_code, center_name, shed_code, shed_name, pen_id, pen_code,
           pen_purpose, lot_id, lot_provenance, category, quality, quantity
    from admin_read.v_cuyes_saldos
    where quantity > 0
      and (cast(:center_code as text) is null or upper(center_code) = upper(:center_code))
    order by center_name, shed_code, pen_code, category, quality
    """
)

_KARDEX_SQL = text(
    """
    select id, movement_id, center_id, center_code, center_name, movement_date, registered_at,
           movement_kind, reason, actor_name, shed_code, pen_code, pen_purpose, lot_id,
           lot_provenance, category, quality, delta, balance_after, compensates_movement_id
    from admin_read.v_cuyes_kardex
    where (cast(:center_code as text) is null or upper(center_code) = upper(:center_code))
    order by movement_date desc, registered_at desc, id
    limit :limit
    """
)


def _center(row: dict) -> dict:
    return {"id": row["center_id"], "code": row["center_code"], "name": row["center_name"]}


def list_cuy_balances(session: Session, center_code: str | None) -> list[CuyBalanceRead]:
    rows = session.execute(_BALANCES_SQL, {"center_code": center_code}).mappings().all()
    return [CuyBalanceRead.model_validate({**row, "center": _center(row)}) for row in rows]


def list_cuy_kardex(
    session: Session, center_code: str | None, limit: int = 500
) -> list[CuyKardexRead]:
    params = {"center_code": center_code, "limit": limit}
    rows = session.execute(_KARDEX_SQL, params).mappings().all()
    return [
        CuyKardexRead.model_validate(
            {
                **row,
                "center": _center(row),
                "kind": row["movement_kind"],
                "kind_label": MOVEMENT_KIND_LABELS.get(row["movement_kind"], row["movement_kind"]),
            }
        )
        for row in rows
    ]
