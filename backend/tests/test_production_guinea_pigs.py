import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.db.session import get_session
from app.main import create_app
from app.modules.catalog.models import Center, Product
from app.modules.identity.models import OperationalActor, User
from app.modules.inventory.models import InventoryBalance, InventoryMovement
from app.modules.inventory.schemas import InventoryMovementCreate
from app.modules.production.models import GuineaPigProduction
from app.modules.production.schemas import BUSINESS_TIME_ZONE, GuineaPigProductionCreate
from app.modules.production.service import (
    GUINEA_PIG_REFERENCE_TYPE,
    PRODUCTION_EVENT_TYPE,
    ProductionValidationError,
    create_guinea_pig_production,
)
from app.modules.traceability.models import TraceabilityEvent

CENTER_ID = uuid.UUID("00000000-0000-0000-0000-000000000101")
PRODUCT_ID = uuid.UUID("00000000-0000-0000-0000-000000000202")
USER_ID = uuid.UUID("00000000-0000-0000-0000-000000000501")
ACTOR_ID = uuid.UUID("00000000-0000-0000-0000-000000000402")


def valid_payload(**overrides) -> GuineaPigProductionCreate:
    data = {
        "production_date": datetime.now(BUSINESS_TIME_ZONE).date().isoformat(),
        "center_id": str(CENTER_ID),
        "category": "Lactantes",
        "quantity": 12,
        "responsible_actor_id": str(ACTOR_ID),
    }
    data.update(overrides)
    return GuineaPigProductionCreate.model_validate(data)


def dependencies(physical: int = 141, reserved: int = 0):
    center = Center(id=CENTER_ID, code="KOTOSH", name="Kotosh", is_active=True)
    product = Product(
        id=PRODUCT_ID, sku="CUYES", name="Cuyes", unit_of_measure="ejemplares", is_active=True
    )
    actor = OperationalActor(id=ACTOR_ID, full_name="Jheni", is_active=True)
    user = User(
        id=USER_ID,
        full_name="Abraham",
        email="abraham@example.test",
        role_id=uuid.UUID("00000000-0000-0000-0000-000000000001"),
        is_active=True,
    )
    balance = InventoryBalance(
        id=uuid.uuid4(),
        center_id=CENTER_ID,
        category="Lactantes",
        physical_quantity=physical,
        reserved_quantity=reserved,
        center=center,
    )
    return center, product, actor, user, balance


def added(session: MagicMock, kind: type) -> list:
    return [call.args[0] for call in session.add.call_args_list if isinstance(call.args[0], kind)]


def test_schema_requires_positive_quantity_known_category_and_no_future_date() -> None:
    with pytest.raises(ValidationError):
        valid_payload(quantity=0)
    with pytest.raises(ValidationError):
        valid_payload(quantity=-3)
    with pytest.raises(ValidationError):
        valid_payload(category="Cuyes grandes")
    tomorrow = datetime.now(BUSINESS_TIME_ZONE).date() + timedelta(days=1)
    with pytest.raises(ValidationError):
        valid_payload(production_date=tomorrow.isoformat())
    with pytest.raises(ValidationError):
        valid_payload(total=10)


def test_public_inventory_api_does_not_accept_production_entries() -> None:
    with pytest.raises(ValidationError):
        InventoryMovementCreate(
            center_id=CENTER_ID,
            category="Lactantes",
            movement_type="PRODUCTION",
            quantity=5,
            description="Entrada manual.",
            occurred_at=datetime.now(UTC),
        )


def test_service_adds_stock_to_inventory_and_records_both_events_in_one_transaction() -> None:
    center, product, actor, user, balance = dependencies()
    session = MagicMock(spec=Session)
    session.bind = None
    # center, product, actor, user, existing count, then inventory: user, balance, product
    session.scalar.side_effect = [center, product, actor, user, 0, user, balance, product]

    payload = valid_payload()
    production = create_guinea_pig_production(session, payload, USER_ID)

    assert production.production_code == f"CUY-KOT-{payload.production_date:%Y%m%d}-001"
    assert production.category == "Lactantes"
    assert production.quantity == 12
    assert production.responsible == "Jheni"
    assert production.registered_by_user_id == USER_ID
    assert balance.physical_quantity == 153

    movements = added(session, InventoryMovement)
    assert len(movements) == 1
    movement = movements[0]
    assert movement.movement_type == "PRODUCTION"
    assert movement.quantity == 12
    assert movement.physical_quantity_before == 141
    assert movement.physical_quantity_after == 153
    assert movement.reference_type == GUINEA_PIG_REFERENCE_TYPE
    assert movement.reference_id == production.id
    assert production.inventory_movement_id == movement.id

    events = added(session, TraceabilityEvent)
    assert len(events) == 2
    production_event = next(e for e in events if e.event_type == PRODUCTION_EVENT_TYPE)
    assert production_event.reference_type == GUINEA_PIG_REFERENCE_TYPE
    assert production_event.reference_id == production.id
    assert production_event.operational_actor_id == ACTOR_ID
    assert production_event.event_metadata["quantity"] == 12
    session.commit.assert_called_once()


def test_service_numbers_productions_of_the_same_day_sequentially() -> None:
    center, product, actor, user, balance = dependencies()
    session = MagicMock(spec=Session)
    session.bind = None
    session.scalar.side_effect = [center, product, actor, user, 2, user, balance, product]

    payload = valid_payload()
    production = create_guinea_pig_production(session, payload, USER_ID)

    assert production.production_code.endswith("-003")


def test_service_rejects_a_category_without_inventory_balance_and_does_not_commit() -> None:
    center, product, actor, user, _balance = dependencies()
    session = MagicMock(spec=Session)
    session.bind = None
    session.scalar.side_effect = [center, product, actor, user, 0, user, None]

    with pytest.raises(ProductionValidationError, match="existencia activa"):
        create_guinea_pig_production(session, valid_payload(), USER_ID)

    session.commit.assert_not_called()


def test_service_rejects_an_inactive_responsible() -> None:
    center, product, _actor, _user, _balance = dependencies()
    session = MagicMock(spec=Session)
    session.bind = None
    session.scalar.side_effect = [center, product, None]

    with pytest.raises(ProductionValidationError, match="responsable"):
        create_guinea_pig_production(session, valid_payload(), USER_ID)


def test_api_exposes_guinea_pig_production_routes_and_requires_authentication() -> None:
    app = create_app()
    paths = app.openapi()["paths"]

    assert set(paths["/api/v1/production/guinea-pigs"]) == {"get", "post"}
    assert set(paths["/api/v1/production/guinea-pigs/{production_id}"]) == {"get"}

    def override_session():
        yield MagicMock(spec=Session)

    app.dependency_overrides[get_session] = override_session
    client = TestClient(app)
    assert client.get("/api/v1/production/guinea-pigs").status_code == 401
    assert client.post("/api/v1/production/guinea-pigs", json={}).status_code == 401


def test_models_keep_the_entry_constraints() -> None:
    movement_checks = {c.name for c in InventoryMovement.__table__.constraints}
    assert "ck_inventory_movements_quantity_sign" in movement_checks
    assert "ck_inventory_movements_quantity_negative" not in movement_checks

    production_table = GuineaPigProduction.__table__
    assert production_table.c.inventory_movement_id.unique is True
    assert production_table.c.production_code.unique is True
    assert production_table.c.quantity.nullable is False
    assert {fk.column.table.name for fk in production_table.foreign_keys} >= {
        "centers",
        "products",
        "users",
        "inventory_movements",
    }
