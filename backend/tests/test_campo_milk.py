import uuid
from datetime import UTC, date, datetime
from decimal import Decimal
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.v1.routes.production import require_admin_user
from app.core.config import Settings, get_settings
from app.db.session import get_session
from app.integration.campo import milk as campo_milk
from app.integration.campo.db import get_campo_session_if_enabled
from app.main import create_app

PRODUCTION_ID = uuid.UUID("10000000-0000-0000-0000-000000000001")
CENTER_ID = uuid.UUID("00000000-0000-0000-0000-000000000101")
PRODUCT_ID = uuid.UUID("00000000-0000-0000-0000-000000000201")
USER_ID = uuid.UUID("00000000-0000-0000-0000-000000000301")


def production_row(**overrides) -> dict:
    row = {
        "id": PRODUCTION_ID,
        "lot_code": "L-20261001-abc",
        "center_id": CENTER_ID,
        "center_code": "KOTOSH",
        "center_name": "Kotosh",
        "product_id": PRODUCT_ID,
        "product_code": "LECHE",
        "product_name": "Leche",
        "unit": "L",
        "production_date": date(2026, 10, 1),
        "responsible_id": USER_ID,
        "responsible_name": "Vilma",
        "total_liters": Decimal("5.500"),
        "published_at": datetime(2026, 10, 1, 12, 0, tzinfo=UTC),
        "author_id": USER_ID,
        "author_name": "Vilma",
    }
    row.update(overrides)
    return row


def session_returning(*results: list[dict]) -> MagicMock:
    """A session whose successive execute() calls return the given row lists."""
    session = MagicMock(spec=Session)
    calls = []
    for rows in results:
        result = MagicMock()
        result.mappings.return_value.all.return_value = rows
        result.mappings.return_value.first.return_value = rows[0] if rows else None
        calls.append(result)
    session.execute.side_effect = calls
    return session


def test_list_maps_field_rows_to_the_shape_the_screens_use() -> None:
    session = session_returning([production_row()])

    productions = campo_milk.list_milk_productions(session, "kotosh")

    assert len(productions) == 1
    production = productions[0]
    assert production.lot_code == "L-20261001-abc"
    assert production.total_liters == Decimal("5.500")
    assert production.center.code == "KOTOSH"
    assert production.product.sku == "LECHE"
    assert production.product.unit_of_measure == "L"
    assert production.responsible == "Vilma"
    assert production.responsible_actor.full_name == "Vilma"
    assert production.registered_by.full_name == "Vilma"
    assert session.execute.call_args.args[1] == {"center_code": "kotosh"}


def test_detail_includes_liters_per_cow_and_none_for_unknown_production() -> None:
    cow = {
        "animal_id": uuid.uuid4(),
        "animal_code": "V-01",
        "animal_name": "Rosita",
        "liters": Decimal("2.500"),
    }
    unnamed = {**cow, "animal_id": uuid.uuid4(), "animal_code": "V-02", "animal_name": ""}
    session = session_returning([production_row()], [cow, unnamed])

    detail = campo_milk.get_milk_production(session, PRODUCTION_ID)

    assert detail is not None
    assert [item.animal_reference for item in detail.details] == ["Rosita", "V-02"]
    assert detail.details[0].liters == Decimal("2.500")

    assert campo_milk.get_milk_production(session_returning([]), PRODUCTION_ID) is None


def test_queries_only_read_the_admin_read_views() -> None:
    for statement in (campo_milk._LIST_SQL, campo_milk._GET_SQL, campo_milk._DETAIL_SQL):
        sql = str(statement).lower()
        assert "admin_read.v_" in sql
        assert sql.strip().startswith("select")
        for forbidden in ("insert ", "update ", "delete ", "drop ", "production_production"):
            assert forbidden not in sql


def build_app(campo_session: Session | None):
    app = create_app()
    app.dependency_overrides[get_session] = lambda: MagicMock(spec=Session)
    app.dependency_overrides[get_campo_session_if_enabled] = lambda: campo_session
    app.dependency_overrides[require_admin_user] = lambda: object()
    return app


def test_routes_read_from_the_field_system_when_it_is_the_data_source() -> None:
    campo_session = session_returning([production_row()])

    response = TestClient(build_app(campo_session)).get("/api/v1/production/milk")

    assert response.status_code == 200
    body = response.json()
    assert body[0]["lot_code"] == "L-20261001-abc"
    assert body[0]["center"]["name"] == "Kotosh"
    assert body[0]["registered_by"]["full_name"] == "Vilma"


def test_detail_route_returns_404_when_the_field_system_has_no_such_production() -> None:
    response = TestClient(build_app(session_returning([]))).get(
        f"/api/v1/production/milk/{PRODUCTION_ID}"
    )

    assert response.status_code == 404


def test_default_data_source_is_local_and_campo_requires_its_own_connection(monkeypatch) -> None:
    monkeypatch.delenv("DATA_SOURCE", raising=False)
    monkeypatch.delenv("CAMPO_DATABASE_URL", raising=False)
    settings = Settings(_env_file=None)
    assert settings.data_source == "local"
    assert settings.campo_database_url is None

    monkeypatch.setenv("DATA_SOURCE", "campo")
    get_settings.cache_clear()
    try:
        app = create_app()
        app.dependency_overrides[get_session] = lambda: MagicMock(spec=Session)
        app.dependency_overrides[require_admin_user] = lambda: object()
        response = TestClient(app).get("/api/v1/production/milk")
        assert response.status_code == 503
        assert "campo" in response.json()["detail"]
    finally:
        get_settings.cache_clear()


@pytest.mark.skipif(
    not __import__("os").getenv("CAMPO_TEST_DATABASE_URL"),
    reason="Prueba contra el esquema real de campo: defina CAMPO_TEST_DATABASE_URL.",
)
def test_adapter_reads_the_real_field_schema_in_read_only_mode(monkeypatch) -> None:
    import os

    from app.integration.campo import db as campo_db

    monkeypatch.setenv("CAMPO_DATABASE_URL", os.environ["CAMPO_TEST_DATABASE_URL"])
    get_settings.cache_clear()
    campo_db.get_campo_engine.cache_clear()
    campo_db.get_campo_session_factory.cache_clear()
    try:
        factory = campo_db.get_campo_session_factory()
        assert factory is not None
        with factory() as session:
            productions = campo_milk.list_milk_productions(session, None)
            assert productions, "La base de referencia debe tener al menos una producción."
            first = productions[0]
            assert first.total_liters > 0
            assert first.lot_code

            detail = campo_milk.get_milk_production(session, first.id)
            assert detail is not None
            assert sum(item.liters for item in detail.details) == first.total_liters

            with pytest.raises(Exception, match="read-only|solo lectura"):
                session.execute(text("create table admin_read.no_debe_existir (a int)"))
    finally:
        campo_db.dispose_campo()
        get_settings.cache_clear()
