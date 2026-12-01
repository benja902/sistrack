"""ADMIN actions on cuyes sales, run through the field system's API (never its tables).

The first action is creating a sale (SALE_CREATE). Prices are entered by the administrator: field
has no price list. Lines are per unit with an exact category and quality; weight and module lines
come later.
"""

import uuid
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import text
from sqlalchemy.orm import Session

from .api_client import CampoApiClient
from .cuyes_inventory import CuyQuality

SaleMode = Literal["DIRECTO", "PUNTO"]


class CuySaleItemCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: Literal["MACHO", "HEMBRA"]
    quality: CuyQuality
    units: int = Field(ge=1, le=100000)
    unit_price: Decimal = Field(gt=0, max_digits=12, decimal_places=2)


class CuySaleCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    center_id: uuid.UUID
    mode: SaleMode
    point_id: uuid.UUID | None = None
    client_name: str = Field(min_length=2, max_length=150)
    client_reference: str = Field(default="", max_length=100)
    client_contact: str = Field(default="", max_length=100)
    currency: Literal["PEN", "USD"] = "PEN"
    reason: str = Field(min_length=3, max_length=500)
    items: list[CuySaleItemCreate] = Field(min_length=1, max_length=50)

    @field_validator("client_name", "client_reference", "client_contact", "reason")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def point_matches_mode(self) -> "CuySaleCreate":
        if self.mode == "PUNTO" and self.point_id is None:
            raise ValueError("Una venta en punto de venta necesita el punto.")
        if self.mode == "DIRECTO" and self.point_id is not None:
            raise ValueError("Una venta de recojo directo no lleva punto de venta.")
        return self

    @model_validator(mode="after")
    def no_repeated_bucket(self) -> "CuySaleCreate":
        keys = [(item.category, item.quality) for item in self.items]
        if len(keys) != len(set(keys)):
            raise ValueError("Cada categoría y calidad solo puede aparecer una vez.")
        return self


class CuySaleDriverAssign(BaseModel):
    model_config = ConfigDict(extra="forbid")

    driver_id: uuid.UUID
    reason: str = Field(min_length=3, max_length=500)
    expected_version: int = Field(ge=1)

    @field_validator("reason")
    @classmethod
    def strip_reason(cls, value: str) -> str:
        return value.strip()


class CuySaleCancel(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reason: str = Field(min_length=3, max_length=500)
    payment_treatment: str = Field(default="", max_length=500)
    expected_version: int = Field(ge=1)

    @field_validator("reason", "payment_treatment")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class CuyDriverOption(BaseModel):
    id: uuid.UUID
    name: str


class CuyLocationOption(BaseModel):
    id: uuid.UUID
    code: str
    name: str


class CuySaleOptions(BaseModel):
    centers: list[CuyLocationOption]
    points: list[CuyLocationOption]


_CENTERS_SQL = text(
    "select id, code, name from admin_read.v_cuyes_centros_habilitados order by name"
)
_POINTS_SQL = text("select id, code, name from admin_read.v_cuyes_puntos_venta order by name")


def get_sale_options(session: Session) -> CuySaleOptions:
    centers = session.execute(_CENTERS_SQL).mappings().all()
    points = session.execute(_POINTS_SQL).mappings().all()
    return CuySaleOptions(
        centers=[CuyLocationOption.model_validate(dict(row)) for row in centers],
        points=[CuyLocationOption.model_validate(dict(row)) for row in points],
    )


def build_create_payload(data: CuySaleCreate) -> dict:
    return {
        "center_id": str(data.center_id),
        "client_name": data.client_name,
        "client_reference": data.client_reference,
        "client_contact": data.client_contact,
        "mode": data.mode,
        "point_id": str(data.point_id) if data.point_id else None,
        "currency": data.currency,
        "reason": data.reason,
        "items": [
            {
                "id": str(uuid.uuid4()),
                "kind": "UNIDAD",
                "units": item.units,
                "category": item.category,
                "quality": item.quality,
                "unit_price": f"{item.unit_price:.2f}",
            }
            for item in data.items
        ],
    }


def create_sale(client: CampoApiClient, data: CuySaleCreate) -> uuid.UUID:
    """Creates the order in field (state SOLICITADO) and returns its id.

    Field notifies the shed workers of the center; no reservation or stock movement happens yet.
    """
    sale_id = uuid.uuid4()
    client.send_command("SALE_CREATE", sale_id, build_create_payload(data))
    return sale_id


_DRIVERS_SQL = text(
    """
    select d.id, d.name
    from admin_read.v_cuyes_conductores d
    join admin_read.v_cuyes_ventas v on v.center_id = d.center_id
    where v.id = :sale_id
    order by d.name
    """
)


def list_drivers_for_sale(session: Session, sale_id: uuid.UUID) -> list[CuyDriverOption]:
    rows = session.execute(_DRIVERS_SQL, {"sale_id": sale_id}).mappings().all()
    return [CuyDriverOption.model_validate(dict(row)) for row in rows]


def assign_driver(client: CampoApiClient, sale_id: uuid.UUID, data: CuySaleDriverAssign) -> None:
    """Assigns the driver of a paid point-of-sale order.

    Field checks the state, the mode and that the driver holds an active TRANSPORTE role in the
    order's center, and notifies the driver.
    """
    client.send_command(
        "SALE_DRIVER",
        sale_id,
        {"driver_id": str(data.driver_id), "reason": data.reason},
        expected_version=data.expected_version,
    )


def cancel_sale(client: CampoApiClient, sale_id: uuid.UUID, data: CuySaleCancel) -> None:
    """Cancels an order that has not left yet.

    Field releases the reservation and, when the order was already paid, demands an explicit
    treatment of that payment and records a financial review.
    """
    payload = {"reason": data.reason}
    if data.payment_treatment:
        payload["payment_treatment"] = data.payment_treatment
    client.send_command("SALE_CANCEL", sale_id, payload, expected_version=data.expected_version)
