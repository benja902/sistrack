import os
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.v1.routes.requests import require_admin_user
from app.core.config import get_settings
from app.db.session import get_session
from app.integration.campo import cuyes_sales as campo_sales
from app.integration.campo.db import get_campo_session_if_enabled
from app.main import create_app

SALE_ID = uuid.UUID("30000000-0000-0000-0000-000000000001")
WHEN = datetime(2026, 10, 2, 15, 0, tzinfo=UTC)


def sale_row(**overrides) -> dict:
    data = {
        "id": SALE_ID,
        "code": "VTA-001",
        "state": "PAGADO",
        "mode": "PUNTO",
        "center_id": uuid.uuid4(),
        "center_code": "KOTOSH",
        "center_name": "Kotosh",
        "point_name": "Punto de venta",
        "client_name": "Cliente Uno",
        "manager_name": "Gladys",
        "driver_name": "Carlos",
        "currency": "PEN",
        "total": Decimal("304.00"),
        "approved_total": None,
        "financial_hold": False,
        "shortage": False,
        "animal_count": 8,
        "created_at": WHEN,
        "updated_at": WHEN,
        "reservation_state": "PAGADA",
        "reservation_expires_at": WHEN,
        "paid_amount": Decimal("304.00"),
        "payment_method": "Yape",
        "paid_at": WHEN,
        "dispatched_at": None,
        "picked_up_at": None,
        "arrived_at": None,
        "delivered_at": None,
        "version": 3,
    }
    data.update(overrides)
    return data


def line_row(**overrides) -> dict:
    data = {
        "id": uuid.uuid4(),
        "kind": "UNIDAD",
        "units": 8,
        "animal_count": 8,
        "category": "HEMBRA",
        "quality": "B",
        "module_name": None,
        "billing_unit": "UN",
        "weight_kg": None,
        "unit_price": Decimal("38.00"),
        "total": Decimal("304.00"),
    }
    data.update(overrides)
    return data


def session_returning(rows: list[dict], lines: list[dict] | None = None) -> MagicMock:
    session = MagicMock(spec=Session)
    main = MagicMock()
    main.mappings.return_value.all.return_value = rows
    main.mappings.return_value.first.return_value = rows[0] if rows else None
    detail = MagicMock()
    detail.mappings.return_value.all.return_value = lines or []
    session.execute.side_effect = [main, detail]
    return session


def test_sale_list_keeps_state_reservation_and_payment_without_private_data() -> None:
    sale = campo_sales.list_cuy_sales(session_returning([sale_row()]), None)[0]

    assert sale.state == "PAGADO"
    assert sale.center.name == "Kotosh"
    assert sale.reservation_state == "PAGADA"
    assert sale.paid_amount == Decimal("304.00")
    dumped = sale.model_dump()
    for private in ("pin", "evidence", "reference", "contact", "client_contact"):
        assert not any(private in key for key in dumped)


def test_unpaid_and_undelivered_sale_has_empty_dates_not_zeroes() -> None:
    sale = campo_sales.list_cuy_sales(
        session_returning(
            [
                sale_row(
                    state="SOLICITADO",
                    reservation_state=None,
                    reservation_expires_at=None,
                    paid_amount=None,
                    payment_method=None,
                    paid_at=None,
                )
            ]
        ),
        None,
    )[0]

    assert sale.paid_amount is None
    assert sale.reservation_state is None
    assert sale.delivered_at is None


def test_detail_includes_lines_and_blank_classification_becomes_none() -> None:
    session = session_returning(
        [sale_row()],
        [line_row(), line_row(kind="MODULO", category="", quality="", module_name="Módulo 1+4")],
    )

    sale = campo_sales.get_cuy_sale(session, SALE_ID)

    assert sale is not None
    assert sale.lines[0].category == "HEMBRA"
    assert sale.lines[1].category is None
    assert sale.lines[1].module_name == "Módulo 1+4"


def test_unknown_sale_is_none() -> None:
    assert campo_sales.get_cuy_sale(session_returning([]), SALE_ID) is None


def test_queries_are_read_only_selects_over_the_views() -> None:
    for statement, view in (
        (campo_sales._LIST_SQL, "admin_read.v_cuyes_ventas"),
        (campo_sales._GET_SQL, "admin_read.v_cuyes_ventas"),
        (campo_sales._LINES_SQL, "admin_read.v_cuyes_ventas_lineas"),
    ):
        sql = str(statement).lower()
        assert view in sql
        assert sql.strip().startswith("select")
        for forbidden in ("insert ", "update ", "delete ", "cuyes_sale", "pin_hash", "evidence"):
            assert forbidden not in sql


def build_app(campo_session: Session | None):
    app = create_app()
    app.dependency_overrides[get_session] = lambda: MagicMock(spec=Session)
    app.dependency_overrides[get_campo_session_if_enabled] = lambda: campo_session
    app.dependency_overrides[require_admin_user] = lambda: object()
    return app


def test_routes_serve_field_sales() -> None:
    client = TestClient(build_app(session_returning([sale_row()])))
    assert client.get("/api/v1/requests/cuyes/ventas").json()[0]["code"] == "VTA-001"

    client = TestClient(build_app(session_returning([sale_row()], [line_row()])))
    detail = client.get(f"/api/v1/requests/cuyes/ventas/{SALE_ID}")
    assert detail.status_code == 200
    assert detail.json()["lines"][0]["quality"] == "B"


def test_unknown_sale_route_is_not_found_and_local_source_has_no_field_routes() -> None:
    client = TestClient(build_app(session_returning([])))
    assert client.get(f"/api/v1/requests/cuyes/ventas/{SALE_ID}").status_code == 404

    client = TestClient(build_app(None))
    assert client.get("/api/v1/requests/cuyes/ventas").status_code == 404


@pytest.mark.parametrize(
    "path",
    [
        "",
        f"/{SALE_ID}/confirm-availability",
        f"/{SALE_ID}/register-payment",
        f"/{SALE_ID}/authorize",
    ],
)
def test_local_request_writes_are_rejected_when_the_source_is_campo(monkeypatch, path) -> None:
    monkeypatch.setenv("DATA_SOURCE", "campo")
    get_settings.cache_clear()
    try:
        response = TestClient(build_app(None)).post(
            f"/api/v1/requests/guinea-pigs{path}", json={}
        )
    finally:
        get_settings.cache_clear()

    assert response.status_code == 409


@pytest.mark.skipif(
    not os.getenv("CAMPO_TEST_DATABASE_URL"),
    reason="Prueba contra el esquema real de campo: defina CAMPO_TEST_DATABASE_URL.",
)
def test_adapter_reads_real_sales_in_every_state(monkeypatch) -> None:
    from app.integration.campo import db as campo_db

    monkeypatch.setenv("CAMPO_DATABASE_URL", os.environ["CAMPO_TEST_DATABASE_URL"])
    get_settings.cache_clear()
    campo_db.get_campo_engine.cache_clear()
    campo_db.get_campo_session_factory.cache_clear()
    try:
        factory = campo_db.get_campo_session_factory()
        assert factory is not None
        with factory() as session:
            sales = {s.code: s for s in campo_sales.list_cuy_sales(session, None)}
            assert sales["VTA-DEMO-001"].state == "SOLICITADO"
            assert sales["VTA-DEMO-001"].reservation_state is None
            assert sales["VTA-DEMO-001"].paid_amount is None
            assert sales["VTA-DEMO-002"].reservation_state == "IMPAGA"
            assert sales["VTA-DEMO-002"].mode == "PUNTO"
            assert sales["VTA-DEMO-002"].point_name == "Punto de venta Huánuco"
            assert sales["VTA-DEMO-003"].paid_amount == Decimal("304.00")
            assert sales["VTA-DEMO-004"].state == "ENTREGADO"
            assert sales["VTA-DEMO-004"].delivered_at is not None
            assert sales["VTA-DEMO-004"].dispatched_at is not None
            assert sales["VTA-DEMO-004"].animal_count == 12

            kotosh_codes = {s.code for s in campo_sales.list_cuy_sales(session, "kotosh")}
            assert {"VTA-DEMO-001", "VTA-DEMO-002", "VTA-DEMO-003", "VTA-DEMO-004"} <= kotosh_codes
            assert campo_sales.list_cuy_sales(session, "CANCHAN") == []

            detail = campo_sales.get_cuy_sale(session, sales["VTA-DEMO-002"].id)
            assert detail is not None
            assert {(line.category, line.quality, line.units) for line in detail.lines} == {
                ("HEMBRA", "A", 6),
                ("MACHO", "B", 4),
            }
            assert campo_sales.get_cuy_sale(session, uuid.uuid4()) is None

            with pytest.raises(Exception, match="ReadOnlySqlTransaction"):
                session.execute(text("create table admin_read.no_debe_existir (a int)"))
    finally:
        campo_db.dispose_campo()
        get_settings.cache_clear()
