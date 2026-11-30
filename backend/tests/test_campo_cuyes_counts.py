import os
import uuid
from datetime import UTC, date, datetime
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.v1.routes.inventory import require_admin_user
from app.core.config import get_settings
from app.db.session import get_session
from app.integration.campo import cuyes_counts as campo_counts
from app.integration.campo.db import get_campo_session_if_enabled
from app.main import create_app

WHEN = datetime(2026, 10, 1, 12, 0, tzinfo=UTC)


def count_row(**overrides) -> dict:
    data = {
        "id": uuid.uuid4(),
        "count_id": uuid.uuid4(),
        "center_id": uuid.uuid4(),
        "center_code": "KOTOSH",
        "center_name": "Kotosh",
        "count_date": date(2026, 10, 1),
        "registered_at": WHEN,
        "state": "PENDIENTE",
        "opening": False,
        "reason": "Conteo mensual",
        "shed_code": "G1",
        "pen_id": uuid.uuid4(),
        "pen_code": "K-G1-P1",
        "pen_purpose": "MATERNIDAD",
        "lot_id": uuid.uuid4(),
        "lot_provenance": "Planta de reproductores",
        "category": "HEMBRA",
        "quality": "A",
        "expected": 40,
        "observed": 37,
        "difference": -3,
        "author_name": "Gladys",
        "reviewed_by_name": None,
        "reviewed_at": None,
    }
    data.update(overrides)
    return data


def session_returning(rows: list[dict]) -> MagicMock:
    session = MagicMock(spec=Session)
    result = MagicMock()
    result.mappings.return_value.all.return_value = rows
    session.execute.return_value = result
    return session


def test_count_keeps_expected_observed_and_negative_difference() -> None:
    count = campo_counts.list_cuy_counts(session_returning([count_row()]), None)[0]

    assert count.state == "PENDIENTE"
    assert (count.expected, count.observed, count.difference) == (40, 37, -3)
    assert count.reviewed_by_name is None
    assert count.center.name == "Kotosh"


def test_query_excludes_opening_counts_and_is_a_read_only_select() -> None:
    sql = str(campo_counts._COUNTS_SQL).lower()

    assert "admin_read.v_cuyes_conteos" in sql
    assert "opening = false" in sql
    assert sql.strip().startswith("select")
    for forbidden in ("insert ", "update ", "delete ", "cuyes_physicalcount", "cuyes_countdetail"):
        assert forbidden not in sql


def build_app(campo_session: Session | None):
    app = create_app()
    app.dependency_overrides[get_session] = lambda: MagicMock(spec=Session)
    app.dependency_overrides[get_campo_session_if_enabled] = lambda: campo_session
    app.dependency_overrides[require_admin_user] = lambda: object()
    return app


def test_route_serves_counts_and_is_not_found_for_the_local_source() -> None:
    client = TestClient(build_app(session_returning([count_row()])))
    assert client.get("/api/v1/inventory/cuyes/conteos").json()[0]["difference"] == -3

    assert TestClient(build_app(None)).get("/api/v1/inventory/cuyes/conteos").status_code == 404


@pytest.mark.skipif(
    not os.getenv("CAMPO_TEST_DATABASE_URL"),
    reason="Prueba contra el esquema real de campo: defina CAMPO_TEST_DATABASE_URL.",
)
def test_adapter_reads_real_counts_in_every_state(monkeypatch) -> None:
    from app.integration.campo import db as campo_db

    monkeypatch.setenv("CAMPO_DATABASE_URL", os.environ["CAMPO_TEST_DATABASE_URL"])
    get_settings.cache_clear()
    campo_db.get_campo_engine.cache_clear()
    campo_db.get_campo_session_factory.cache_clear()
    try:
        factory = campo_db.get_campo_session_factory()
        assert factory is not None
        with factory() as session:
            counts = campo_counts.list_cuy_counts(session, None)
            assert {c.state for c in counts} == {"PENDIENTE", "APLICADO", "RECHAZADO"}
            assert counts[0].count_date >= counts[-1].count_date

            pending = [c for c in counts if c.state == "PENDIENTE" and c.difference != 0]
            assert [(c.category, c.difference) for c in pending] == [("HEMBRA", -3)]

            differing = campo_counts.list_cuy_counts(session, None, only_differences=True)
            assert differing and all(c.difference != 0 for c in differing)
            assert len(differing) < len(counts)

            assert campo_counts.list_cuy_counts(session, "canchan") == []
            rejected = [c for c in counts if c.state == "RECHAZADO"][0]
            assert rejected.reviewed_by_name == "Carlos Conductor"
    finally:
        campo_db.dispose_campo()
        get_settings.cache_clear()
