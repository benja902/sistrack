import os
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.v1.routes.logistics import require_admin_user
from app.core.config import get_settings
from app.db.session import get_session
from app.integration.campo import logistics as campo_logistics
from app.integration.campo.db import get_campo_session_if_enabled
from app.main import create_app

DISPATCH_ID = uuid.UUID("20000000-0000-0000-0000-000000000001")
USER = uuid.UUID("00000000-0000-0000-0000-000000000301")
WHEN = datetime(2026, 10, 1, 12, 0, tzinfo=UTC)


def row(**overrides) -> dict:
    data = {
        "id": DISPATCH_ID,
        "code": "ENT-001",
        "state": "RECIBIDO",
        "published_at": WHEN,
        "origin_id": uuid.uuid4(),
        "origin_code": "KOTOSH",
        "origin_name": "Kotosh",
        "destination_name": "Punto de venta",
        "emitter_id": USER,
        "emitter_name": "Vilma",
        "driver_id": uuid.uuid4(),
        "driver_name": "Lolo",
        "sent_quantity": Decimal("20.000"),
        "lot_codes": "L-001",
        "picked_up_at": WHEN,
        "picked_up_by_id": uuid.uuid4(),
        "picked_up_by_name": "Lolo",
        "received_at": WHEN,
        "received_by_id": uuid.uuid4(),
        "received_by_name": "María",
        "received_quantity": Decimal("19.500"),
        "difference": Decimal("-0.500"),
        "received_conformity_id": uuid.uuid4(),
        "received_registered_at": WHEN,
        "product_id": uuid.uuid4(),
        "product_code": "LECHE",
        "product_name": "Leche",
        "unit": "L",
        "production_id": uuid.uuid4(),
    }
    data.update(overrides)
    return data


def session_returning(rows: list[dict]) -> MagicMock:
    session = MagicMock(spec=Session)
    result = MagicMock()
    result.mappings.return_value.all.return_value = rows
    result.mappings.return_value.first.return_value = rows[0] if rows else None
    session.execute.return_value = result
    return session


def test_received_delivery_with_difference_maps_to_a_completed_dispatch() -> None:
    dispatches = campo_logistics.list_dispatches(session_returning([row()]), None)

    dispatch = dispatches[0]
    assert dispatch.status == "COMPLETED"
    assert dispatch.dispatch_code == "ENT-001"
    assert dispatch.source_type == "MILK_PRODUCTION"
    assert dispatch.source_code == "L-001"
    assert dispatch.delivery_mode == "DRIVER"
    assert dispatch.driver_actor.full_name == "Lolo"
    assert dispatch.center.name == "Kotosh"
    assert dispatch.quantity == Decimal("20.000")
    assert dispatch.dispatched_by_user.full_name == "Lolo"
    assert dispatch.reception is not None
    assert dispatch.reception.difference == Decimal("-0.500")
    assert dispatch.reception.status == "WITH_DIFFERENCE"
    assert dispatch.reception.received_by_user.full_name == "María"


def test_a_matching_reception_is_conforming() -> None:
    dispatch = campo_logistics.list_dispatches(
        session_returning(
            [row(received_quantity=Decimal("20.000"), difference=Decimal("0.000"))]
        ),
        None,
    )[0]

    assert dispatch.reception.status == "CONFORMING"
    assert dispatch.reception.difference == Decimal("0")


@pytest.mark.parametrize(
    ("state", "status", "has_departure"),
    [
        ("PENDIENTE_RECOGIDA", "PENDING", False),
        ("EN_CAMINO", "IN_TRANSIT", True),
    ],
)
def test_delivery_without_reception_has_no_reception_and_no_zero_difference(
    state, status, has_departure
) -> None:
    pending = row(
        state=state,
        received_at=None,
        received_by_id=None,
        received_by_name=None,
        received_quantity=None,
        difference=None,
        received_conformity_id=None,
        received_registered_at=None,
        picked_up_at=WHEN if has_departure else None,
        picked_up_by_id=uuid.uuid4() if has_departure else None,
        picked_up_by_name="Lolo" if has_departure else None,
    )

    dispatch = campo_logistics.list_dispatches(session_returning([pending]), None)[0]

    assert dispatch.status == status
    assert dispatch.reception is None
    assert (dispatch.dispatched_at is not None) is has_departure
    assert (dispatch.dispatched_by_user is not None) is has_departure


def test_queries_are_read_only_selects_over_the_views() -> None:
    for statement in (
        campo_logistics._LIST_SQL,
        campo_logistics._RECEPTIONS_SQL,
        campo_logistics._GET_SQL,
    ):
        sql = str(statement).lower()
        assert "admin_read.v_entregas" in sql
        assert sql.strip().startswith("select")
        assert "cancelado" not in sql
        for forbidden in ("insert ", "update ", "delete ", "traceability_"):
            assert forbidden not in sql


def build_app(campo_session: Session | None):
    app = create_app()
    app.dependency_overrides[get_session] = lambda: MagicMock(spec=Session)
    app.dependency_overrides[get_campo_session_if_enabled] = lambda: campo_session
    app.dependency_overrides[require_admin_user] = lambda: object()
    return app


def test_routes_serve_field_deliveries_and_receptions() -> None:
    client = TestClient(build_app(session_returning([row()])))

    listing = client.get("/api/v1/logistics/dispatches")
    receptions = client.get("/api/v1/logistics/receptions")
    detail = client.get(f"/api/v1/logistics/receptions/{DISPATCH_ID}")

    assert listing.status_code == receptions.status_code == detail.status_code == 200
    assert listing.json()[0]["reception"]["status"] == "WITH_DIFFERENCE"
    assert detail.json()["dispatch_code"] == "ENT-001"


def test_unknown_or_pending_delivery_is_not_found_as_a_reception() -> None:
    assert (
        TestClient(build_app(session_returning([]))).get(
            f"/api/v1/logistics/dispatches/{DISPATCH_ID}"
        ).status_code
        == 404
    )

    pending = row(
        state="PENDIENTE_RECOGIDA",
        picked_up_at=None,
        received_quantity=None,
        difference=None,
    )
    response = TestClient(build_app(session_returning([pending]))).get(
        f"/api/v1/logistics/receptions/{DISPATCH_ID}"
    )
    assert response.status_code == 404


@pytest.mark.skipif(
    not os.getenv("CAMPO_TEST_DATABASE_URL"),
    reason="Prueba contra el esquema real de campo: defina CAMPO_TEST_DATABASE_URL.",
)
def test_adapter_reads_real_deliveries_with_every_state(monkeypatch) -> None:
    from app.integration.campo import db as campo_db

    monkeypatch.setenv("CAMPO_DATABASE_URL", os.environ["CAMPO_TEST_DATABASE_URL"])
    get_settings.cache_clear()
    campo_db.get_campo_engine.cache_clear()
    campo_db.get_campo_session_factory.cache_clear()
    try:
        factory = campo_db.get_campo_session_factory()
        assert factory is not None
        with factory() as session:
            listing = campo_logistics.list_dispatches(session, None)
            dispatches = {d.dispatch_code: d for d in listing}
            assert dispatches["ENT-DEMO-001"].status == "COMPLETED"
            assert dispatches["ENT-DEMO-001"].reception.status == "CONFORMING"
            assert dispatches["ENT-DEMO-002"].reception.status == "WITH_DIFFERENCE"
            assert dispatches["ENT-DEMO-002"].reception.difference == Decimal("-0.500")
            assert dispatches["ENT-DEMO-003"].status == "IN_TRANSIT"
            assert dispatches["ENT-DEMO-003"].reception is None
            assert dispatches["ENT-DEMO-004"].status == "PENDING"
            assert dispatches["ENT-DEMO-004"].dispatched_at is None

            receptions = campo_logistics.list_receptions(session, None)
            assert {d.dispatch_code for d in receptions} == {
                "ENT-DEMO-001",
                "ENT-DEMO-002",
                "ENT-DEMO-003",
            }

            by_center = campo_logistics.list_dispatches(session, "demo_leche")
            assert len(by_center) == 4
            assert campo_logistics.list_dispatches(session, "OTRO") == []

            first = dispatches["ENT-DEMO-002"]
            assert campo_logistics.get_dispatch(session, first.id).dispatch_code == "ENT-DEMO-002"
            assert campo_logistics.get_dispatch(session, uuid.uuid4()) is None

            with pytest.raises(Exception, match="ReadOnlySqlTransaction"):
                session.execute(text("create table admin_read.no_debe_existir (a int)"))
    finally:
        campo_db.dispose_campo()
        get_settings.cache_clear()
