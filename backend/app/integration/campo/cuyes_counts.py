"""Adapter: cuyes physical counts read from the field system's admin_read views (D-32, D-33).

A count compares what the system expected in a pen with what the shed worker observed. Field
marks it PENDIENTE until an ADMIN reviews it (APLICADO or RECHAZADO). A negative difference
means missing animals.
"""

import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from .cuyes_inventory import CuyCategory, CuyCenterRead, CuyPurpose, CuyQuality

CountState = Literal["PENDIENTE", "APLICADO", "RECHAZADO"]


class CuyCountRead(BaseModel):
    id: uuid.UUID
    count_id: uuid.UUID
    center: CuyCenterRead
    count_date: date
    registered_at: datetime
    state: CountState
    opening: bool
    reason: str
    shed_code: str
    pen_id: uuid.UUID
    pen_code: str
    pen_purpose: CuyPurpose
    lot_id: uuid.UUID
    lot_provenance: str
    category: CuyCategory
    quality: CuyQuality
    expected: int
    observed: int
    difference: int
    author_name: str
    reviewed_by_name: str | None
    reviewed_at: datetime | None


_COUNTS_SQL = text(
    """
    select id, count_id, center_id, center_code, center_name, count_date, registered_at, state,
           opening, reason, shed_code, pen_id, pen_code, pen_purpose, lot_id, lot_provenance,
           category, quality, expected, observed, difference, author_name, reviewed_by_name,
           reviewed_at
    from admin_read.v_cuyes_conteos
    where opening = false
      and (cast(:center_code as text) is null or upper(center_code) = upper(:center_code))
      and (not cast(:only_differences as boolean) or difference <> 0)
    order by count_date desc, registered_at desc, pen_code, category, quality
    limit :limit
    """
)


def list_cuy_counts(
    session: Session,
    center_code: str | None,
    only_differences: bool = False,
    limit: int = 500,
) -> list[CuyCountRead]:
    params = {"center_code": center_code, "only_differences": only_differences, "limit": limit}
    rows = session.execute(_COUNTS_SQL, params).mappings().all()
    return [
        CuyCountRead.model_validate(
            {
                **row,
                "center": {
                    "id": row["center_id"],
                    "code": row["center_code"],
                    "name": row["center_name"],
                },
            }
        )
        for row in rows
    ]
