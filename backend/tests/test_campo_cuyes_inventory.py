import os
import uuid
from datetime import UTC, date, datetime
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.v1.routes.inventory import require_admin_user
from app.core.config import get_settings
from app.db.session import get_session
from app.integration.campo import cuyes_inventory as campo_cuyes
from app.integration.campo.db import get_campo_session_if_enabled
from app.main import create_app

WHEN = datetime(2026, 10, 1, 12, 0, tzinfo=UTC)


def balance_row(**overrides) -> dict:
    data = {
        "id": uuid.uuid4(),
        "center_id": uuid.uuid4(),
        "center_code": "KOTOSH",
        "center_name": "Kotosh",
        "shed_code": "G1",
        "shed_name": "Galpón 1",
        "pen_id": uuid.uuid4(),
        "pen_code": "K-G1-P1",
        "pen_purpose": "MATERNIDAD",
        "lot_id": uuid.uuid4(),
        "lot_provenance": "Planta de reproductores",
        "category": "HEMBRA",
        "quality": "A",
        "quantity": 40,
    }
    data.update(overrides)
    return data


def kardex_row(**overrides) -> dict:
    data = {
        "id": uuid.uuid4(),
        "movement_id": uuid.uuid4(),
        "center_id": uuid.uuid4(),
        "center_code": "KOTOSH",
        "center_name": "Kotosh",
        "movement_date": date(2026, 9, 8),
        "registered_at": WHEN,
        "movement_kind": "DEATH",
        "reason": "Mortalidad de lactantes",
        "actor_name": "Gladys",
        "shed_code": "G1",
        "pen_code": "K-G1-P1",
        "pen_purpose": "MATERNIDAD",
        "lot_id": uuid.uuid4(),
        "lot_provenance": "Planta de reproductores",
        "category": "LACTANTE",
        "quality": "SIN_CLASIFICAR",
        "delta": -4,
        "balance_after": 56,
        "compensates_movement_id": None,
    }
    data.update(overrides)
    return data


def session_returning(rows: list[dict]) -> MagicMock:
    session = MagicMock(spec=Session)
    result = MagicMock()
    result.mappings.return_value.all.return_value = rows
    session.execute.return_value = result
    return session


def test_balances_keep_field_classification_and_pen_purpose() -> None:
    balances = campo_cuyes.list_cuy_balances(session_returning([balance_row()]), None)

    balance = balances[0]
    assert balance.center.name == "Kotosh"
    assert balance.category == "HEMBRA"
    assert balance.quality == "A"
    assert balance.pen_purpose == "MATERNIDAD"
    assert balance.quantity == 40


def test_kardex_translates_movement_kind_and_keeps_unknown_kinds_readable() -> None:
    known, unknown = campo_cuyes.list_cuy_kardex(
        session_returning([kardex_row(), kardex_row(movement_kind="NUEVO_TIPO")]), None
    )

    assert known.kind_label == "Mortalidad"
    assert known.delta == -4
    assert known.balance_after == 56
    assert unknown.kind_label == "NUEVO_TIPO"


def test_queries_are_read_only_selects_over_the_views() -> None:
    for statement, view in (
        (campo_cuyes._BALANCES_SQL, "admin_read.v_cuyes_saldos"),
        (campo_cuyes._KARDEX_SQL, "admin_read.v_cuyes_kardex"),
    ):
        sql = str(statement).lower()
        assert view in sql
        assert sql.strip().startswith("select")
        for forbidden in ("insert ", "update ", "delete ", "cuyes_balance", "cuyes_ledgerline"):
            assert forbidden not in sql


def build_app(campo_session: Session | None):
    app = create_app()
    app.dependency_overrides[get_session] = lambda: MagicMock(spec=Session)
    app.dependency_overrides[get_campo_session_if_enabled] = lambda: campo_session
    app.dependency_overrides[require_admin_user] = lambda: object()
    return app


def test_routes_serve_field_balances_and_kardex() -> None:
    client = TestClient(build_app(session_returning([balance_row()])))

    assert client.get("/api/v1/inventory/cuyes/saldos").json()[0]["quantity"] == 40

    client = TestClient(build_app(session_returning([kardex_row()])))
    assert client.get("/api/v1/inventory/cuyes/kardex").json()[0]["kind_label"] == "Mortalidad"


def test_field_routes_are_not_found_when_the_source_is_local() -> None:
    client = TestClient(build_app(None))

    assert client.get("/api/v1/inventory/cuyes/saldos").status_code == 404
    assert client.get("/api/v1/inventory/cuyes/kardex").status_code == 404


def test_source_endpoint_reports_the_configured_data_source(monkeypatch) -> None:
    monkeypatch.setenv("DATA_SOURCE", "campo")
    get_settings.cache_clear()
    try:
        response = TestClient(build_app(None)).get("/api/v1/inventory/source")
    finally:
        get_settings.cache_clear()

    assert response.json() == {"data_source": "campo"}


def test_local_movements_are_rejected_when_the_source_is_campo(monkeypatch) -> None:
    monkeypatch.setenv("DATA_SOURCE", "campo")
    get_settings.cache_clear()
    try:
        response = TestClient(build_app(None)).post(
            "/api/v1/inventory/movements",
            json={
                "center_id": str(uuid.uuid4()),
                "category": "Lactantes",
                "movement_type": "MORTALITY",
                "quantity": -1,
                "description": "Prueba",
                "occurred_at": "2026-10-01T12:00:00Z",
            },
        )
    finally:
        get_settings.cache_clear()

    assert response.status_code == 409


@pytest.mark.skipif(
    not os.getenv("CAMPO_TEST_DATABASE_URL"),
    reason="Prueba contra el esquema real de campo: defina CAMPO_TEST_DATABASE_URL.",
)
def test_adapter_reads_real_inventory_and_kardex_agree(monkeypatch) -> None:
    from app.integration.campo import db as campo_db

    monkeypatch.setenv("CAMPO_DATABASE_URL", os.environ["CAMPO_TEST_DATABASE_URL"])
    get_settings.cache_clear()
    campo_db.get_campo_engine.cache_clear()
    campo_db.get_campo_session_factory.cache_clear()
    try:
        factory = campo_db.get_campo_session_factory()
        assert factory is not None
        with factory() as session:
            balances = campo_cuyes.list_cuy_balances(session, None)
            assert {b.center.code for b in balances} == {"KOTOSH", "CANCHAN"}
            assert all(b.quantity > 0 for b in balances)
            assert {b.category for b in balances} <= {"MACHO", "HEMBRA", "LACTANTE"}
            assert len(campo_cuyes.list_cuy_balances(session, "canchan")) == 3
            assert campo_cuyes.list_cuy_balances(session, "OTRO") == []

            kardex = campo_cuyes.list_cuy_kardex(session, None)
            assert kardex[0].movement_date >= kardex[-1].movement_date
            assert {k.kind for k in kardex} >= {"OPEN", "BIRTH", "WEAN", "DEATH"}

            # El saldo vigente de cada cubeta es el último balance_after del Kardex.
            latest: dict[tuple, int] = {}
            for line in reversed(kardex):  # de la más antigua a la más reciente
                latest[(line.pen_code, line.category, line.quality)] = line.balance_after
            for balance in balances:
                key = (balance.pen_code, balance.category, balance.quality)
                assert latest[key] == balance.quantity

            with pytest.raises(Exception, match="ReadOnlySqlTransaction"):
                session.execute(text("create table admin_read.no_debe_existir (a int)"))
    finally:
        campo_db.dispose_campo()
        get_settings.cache_clear()
