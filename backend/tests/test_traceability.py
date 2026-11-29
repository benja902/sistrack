from unittest.mock import MagicMock

from fastapi.testclient import TestClient
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Session

from app.db.session import get_session
from app.main import create_app
from app.modules.traceability.service import list_traceability_references


def test_traceability_api_exposes_read_only_route_and_requires_authentication() -> None:
    app = create_app()
    assert set(app.openapi()["paths"]["/api/v1/traceability"]) == {"get"}
    assert set(app.openapi()["paths"]["/api/v1/traceability/references"]) == {"get"}

    def override_session():
        yield MagicMock(spec=Session)

    app.dependency_overrides[get_session] = override_session
    assert TestClient(app).get("/api/v1/traceability").status_code == 401
    assert TestClient(app).get("/api/v1/traceability/references").status_code == 401


def test_reference_picker_uses_one_bounded_query_with_center_and_product_filter() -> None:
    session = MagicMock(spec=Session)
    session.execute.return_value.mappings.return_value = []

    assert list_traceability_references(session, "KOTOSH", "Leche", limit=12) == []

    statement = session.execute.call_args.args[0]
    sql = str(statement.compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}))
    assert sql.count("UNION ALL") == 3
    assert "milk_productions" in sql
    assert "guinea_pig_requests" in sql
    assert "dispatches" in sql
    assert "incidents" in sql
    assert sql.count("'%%LECHE%%'") == 8
    assert sql.count("'KOTOSH'") == 4
    assert "LIMIT 12" in sql
