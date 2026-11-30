import json
import os
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from unittest.mock import MagicMock

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.api.v1.routes.requests import get_api_client, require_admin_user
from app.core.config import get_settings
from app.db.session import get_session
from app.integration.campo import cuyes_sales_commands as commands
from app.integration.campo.api_client import (
    CampoApiClient,
    CampoApiError,
    CampoApiNotConfiguredError,
    get_campo_api_client,
)
from app.integration.campo.db import get_campo_session_if_enabled
from app.main import create_app

DEVICE = uuid.UUID("11111111-1111-1111-1111-111111111111")
CENTER = uuid.UUID("22222222-2222-2222-2222-222222222222")
POINT = uuid.UUID("33333333-3333-3333-3333-333333333333")


class FakeCampo:
    """Minimal stand-in for field's API: session cookie, CSRF cookie and a command endpoint."""

    def __init__(self) -> None:
        self.requests: list[httpx.Request] = []
        self.sessions: set[str] = set()
        self.expire_next_command = False
        self.reject_login = False
        self.command_reply: tuple[int, dict] | None = None

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        path = request.url.path
        if path == "/api/v1/auth/csrf":
            return httpx.Response(
                200, json={"csrf_token": "tok"}, headers={"set-cookie": "csrftoken=tok; Path=/"}
            )
        if path == "/api/v1/auth/login":
            if request.headers.get("x-csrftoken") != "tok":
                return httpx.Response(403, json=_error("CSRF_FAILED", "CSRF", retryable=True))
            if self.reject_login:
                return httpx.Response(401, json=_error("INVALID_CREDENTIALS", "Usuario o clave."))
            session = f"s{len(self.sessions) + 1}"
            self.sessions.add(session)
            return httpx.Response(
                200, json={}, headers={"set-cookie": f"sessionid={session}; Path=/"}
            )
        cookie = request.headers.get("cookie", "")
        session = next((s for s in self.sessions if f"sessionid={s}" in cookie), None)
        if session is None or (path.endswith("/commands") and self.expire_next_command):
            self.expire_next_command = False
            self.sessions.clear()
            return httpx.Response(401, json=_error("SESSION_EXPIRED", "Sesión vencida.", True))
        if path == "/api/v1/devices":
            return httpx.Response(200, json={"id": json.loads(request.content)["id"]})
        if path.endswith("/commands"):
            if self.command_reply:
                status, body = self.command_reply
                return httpx.Response(status, json=body)
            envelope = json.loads(request.content)
            return httpx.Response(
                200,
                json={
                    "event_id": envelope["event_id"],
                    "status": "APLICADA",
                    "entity_id": envelope["entity_id"],
                    "result": {"state": "SOLICITADO"},
                    "error": None,
                },
            )
        return httpx.Response(404, json=_error("NOT_FOUND", "No existe."))


def _error(code: str, message: str, retryable: bool = False) -> dict:
    return {"code": code, "message": message, "field_errors": {}, "retryable": retryable}


def make_client(fake: FakeCampo) -> CampoApiClient:
    return CampoApiClient(
        "https://campo.example", "admin_sitrack", "clave", DEVICE,
        transport=httpx.MockTransport(fake.handler),
    )


def sale_data(**overrides) -> commands.CuySaleCreate:
    values = {
        "center_id": CENTER,
        "mode": "PUNTO",
        "point_id": POINT,
        "client_name": "Cliente Uno",
        "reason": "Pedido por teléfono",
        "items": [{"category": "HEMBRA", "quality": "A", "units": 5, "unit_price": "40.00"}],
    }
    values.update(overrides)
    return commands.CuySaleCreate.model_validate(values)


def test_login_registers_the_device_once_and_sends_csrf_and_origin_on_every_write() -> None:
    fake = FakeCampo()
    client = make_client(fake)

    client.send_command("SALE_CREATE", uuid.uuid4(), {"x": 1})
    client.send_command("SALE_CREATE", uuid.uuid4(), {"x": 2})

    paths = [r.url.path for r in fake.requests]
    assert paths.count("/api/v1/auth/login") == 1
    assert paths.count("/api/v1/devices") == 1
    assert paths.count("/api/v1/cuyes/sales/commands") == 2
    command = fake.requests[-1]
    assert command.headers["x-csrftoken"] == "tok"
    assert command.headers["origin"] == "https://campo.example"
    envelope = json.loads(command.content)
    assert envelope["device_id"] == str(DEVICE)
    assert envelope["type"] == "SALE_CREATE"
    assert "+00:00" in envelope["occurred_at"]


def test_each_command_gets_a_fresh_event_id_unless_one_is_given() -> None:
    fake = FakeCampo()
    client = make_client(fake)
    event = uuid.uuid4()

    client.send_command("SALE_CREATE", uuid.uuid4(), {}, event_id=event)
    client.send_command("SALE_CREATE", uuid.uuid4(), {})

    sent = [json.loads(r.content) for r in fake.requests if r.url.path.endswith("/commands")]
    assert sent[0]["event_id"] == str(event)
    assert sent[1]["event_id"] != sent[0]["event_id"]


def test_an_expired_session_logs_in_again_once_and_retries() -> None:
    fake = FakeCampo()
    client = make_client(fake)
    client.send_command("SALE_CREATE", uuid.uuid4(), {})
    fake.expire_next_command = True

    result = client.send_command("SALE_CREATE", uuid.uuid4(), {})

    assert result == {"state": "SOLICITADO"}
    assert [r.url.path for r in fake.requests].count("/api/v1/auth/login") == 2


def test_wrong_credentials_surface_the_field_message() -> None:
    fake = FakeCampo()
    fake.reject_login = True

    with pytest.raises(CampoApiError) as error:
        make_client(fake).send_command("SALE_CREATE", uuid.uuid4(), {})

    assert (error.value.status, error.value.code) == (401, "INVALID_CREDENTIALS")


def test_a_rejected_command_reads_the_error_from_the_operation_receipt() -> None:
    fake = FakeCampo()
    fake.command_reply = (
        404,
        {
            "status": "RECHAZADA",
            "result": {},
            "error": _error("NOT_FOUND", "Registro no disponible."),
        },
    )

    with pytest.raises(CampoApiError) as error:
        make_client(fake).send_command("SALE_CREATE", uuid.uuid4(), {})

    assert (error.value.status, error.value.code) == (404, "NOT_FOUND")
    assert error.value.message == "Registro no disponible."


def test_a_network_failure_is_reported_as_unreachable() -> None:
    def broken(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("sin red")

    client = CampoApiClient(
        "https://campo.example", "u", "p", DEVICE, transport=httpx.MockTransport(broken)
    )

    with pytest.raises(CampoApiError) as error:
        client.send_command("SALE_CREATE", uuid.uuid4(), {})

    assert (error.value.status, error.value.code) == (0, "CAMPO_UNREACHABLE")


def test_create_payload_has_exact_lines_without_exposing_extra_fields() -> None:
    payload = commands.build_create_payload(
        sale_data(
            items=[
                {"category": "HEMBRA", "quality": "A", "units": 5, "unit_price": "40"},
                {
                    "category": "MACHO",
                    "quality": "SIN_CLASIFICAR",
                    "units": 2,
                    "unit_price": "30.5",
                },
            ]
        )
    )

    assert payload["mode"] == "PUNTO"
    assert payload["point_id"] == str(POINT)
    assert [item["unit_price"] for item in payload["items"]] == ["40.00", "30.50"]
    assert all(item["kind"] == "UNIDAD" for item in payload["items"])
    assert len({item["id"] for item in payload["items"]}) == 2


@pytest.mark.parametrize(
    "overrides",
    [
        {"mode": "PUNTO", "point_id": None},
        {"mode": "DIRECTO", "point_id": POINT},
        {"items": []},
        {"client_name": " "},
        {
            "items": [
                {"category": "MACHO", "quality": "A", "units": 1, "unit_price": "10"},
                {"category": "MACHO", "quality": "A", "units": 2, "unit_price": "10"},
            ]
        },
        {"items": [{"category": "MACHO", "quality": "A", "units": 0, "unit_price": "10"}]},
        {"items": [{"category": "MACHO", "quality": "A", "units": 1, "unit_price": "0"}]},
        {"items": [{"category": "LACTANTE", "quality": "A", "units": 1, "unit_price": "10"}]},
    ],
)
def test_invalid_sales_are_rejected_before_calling_field(overrides) -> None:
    with pytest.raises(ValidationError):
        sale_data(**overrides)


def build_app(api_client, campo_session):
    app = create_app()
    app.dependency_overrides[get_session] = lambda: MagicMock(spec=Session)
    app.dependency_overrides[get_campo_session_if_enabled] = lambda: campo_session
    app.dependency_overrides[require_admin_user] = lambda: object()
    app.dependency_overrides[get_api_client] = lambda: api_client
    return app


BODY = {
    "center_id": str(CENTER),
    "mode": "PUNTO",
    "point_id": str(POINT),
    "client_name": "Cliente Uno",
    "reason": "Pedido por teléfono",
    "items": [{"category": "HEMBRA", "quality": "A", "units": 5, "unit_price": "40.00"}],
}


def post_sale(api_client, campo_session=MagicMock(spec=Session), body=BODY):
    return TestClient(build_app(api_client, campo_session)).post(
        "/api/v1/requests/cuyes/ventas", json=body
    )


def test_route_maps_field_rejections_to_clear_http_errors() -> None:
    cases = [
        (CampoApiError(0, "CAMPO_UNREACHABLE", "No se pudo conectar."), 503),
        (CampoApiError(422, "VALIDATION_ERROR", "Revise los campos."), 422),
        (CampoApiError(403, "PERMISSION_DENIED", "Se requiere ADMIN global."), 502),
        (CampoApiError(401, "INVALID_CREDENTIALS", "Usuario o clave."), 502),
        (CampoApiError(409, "INVALID_STATE", "Estado no permitido."), 409),
    ]
    for error, expected in cases:
        client = MagicMock(spec=CampoApiClient)
        client.send_command.side_effect = error
        response = post_sale(client)
        assert response.status_code == expected, error.code
        assert "detail" in response.json()


def test_route_without_field_data_source_is_not_found_and_never_calls_field() -> None:
    client = MagicMock(spec=CampoApiClient)

    response = post_sale(client, campo_session=None)

    assert response.status_code == 404
    client.send_command.assert_not_called()


def test_route_rejects_an_invalid_body_with_422() -> None:
    client = MagicMock(spec=CampoApiClient)

    response = post_sale(client, body={**BODY, "point_id": None})

    assert response.status_code == 422
    client.send_command.assert_not_called()


def test_route_creates_the_sale_in_field_then_reads_it_back(monkeypatch) -> None:
    client = MagicMock(spec=CampoApiClient)
    seen = {}

    def fake_get(session, sale_id):
        seen["sale_id"] = sale_id
        return None

    monkeypatch.setattr("app.api.v1.routes.requests.campo_sales.get_cuy_sale", fake_get)

    response = post_sale(client)

    assert client.send_command.call_count == 1
    command_type, entity_id, payload = client.send_command.call_args.args
    assert command_type == "SALE_CREATE"
    assert entity_id == seen["sale_id"]
    assert payload["items"][0]["unit_price"] == "40.00"
    assert response.status_code == 502  # created, but not readable yet


def test_unconfigured_api_client_answers_503(monkeypatch) -> None:
    monkeypatch.delenv("CAMPO_API_URL", raising=False)
    get_settings.cache_clear()
    get_campo_api_client.cache_clear()
    app = build_app(None, MagicMock(spec=Session))
    del app.dependency_overrides[get_api_client]
    try:
        with pytest.raises(CampoApiNotConfiguredError):
            get_campo_api_client()
        response = TestClient(app).post("/api/v1/requests/cuyes/ventas", json=BODY)
    finally:
        get_settings.cache_clear()
        get_campo_api_client.cache_clear()

    assert response.status_code == 503


def test_options_route_lists_centers_and_points() -> None:
    session = MagicMock(spec=Session)
    centers = MagicMock()
    centers.mappings.return_value.all.return_value = [
        {"id": CENTER, "code": "KOTOSH", "name": "Kotosh"}
    ]
    points = MagicMock()
    points.mappings.return_value.all.return_value = [{"id": POINT, "code": "P1", "name": "Punto"}]
    session.execute.side_effect = [centers, points]

    response = TestClient(build_app(MagicMock(), session)).get(
        "/api/v1/requests/cuyes/ventas/opciones"
    )

    assert response.status_code == 200
    assert response.json()["centers"][0]["code"] == "KOTOSH"
    assert response.json()["points"][0]["name"] == "Punto"


@pytest.mark.skipif(
    not (
        os.getenv("CAMPO_API_TEST_URL")
        and os.getenv("CAMPO_API_TEST_PASSWORD")
        and os.getenv("CAMPO_TEST_DATABASE_URL")
    ),
    reason="Prueba contra el Django real de campo: defina CAMPO_API_TEST_URL, "
    "CAMPO_API_TEST_PASSWORD y CAMPO_TEST_DATABASE_URL (ver docs/integracion-campo.md).",
)
def test_real_field_api_creates_a_sale_that_the_views_show() -> None:
    from sqlalchemy import create_engine

    from app.integration.campo import cuyes_sales as campo_sales

    client = CampoApiClient(
        os.environ["CAMPO_API_TEST_URL"],
        os.getenv("CAMPO_API_TEST_USERNAME", "admin_sitrack"),
        os.environ["CAMPO_API_TEST_PASSWORD"],
        DEVICE,
    )
    engine = create_engine(os.environ["CAMPO_TEST_DATABASE_URL"])
    try:
        with Session(engine) as session:
            options = commands.get_sale_options(session)
            center = next(c for c in options.centers if c.code == "KOTOSH")
            data = commands.CuySaleCreate(
                center_id=center.id,
                mode="DIRECTO",
                client_name="Cliente de integración",
                reason="Prueba automática de integración",
                items=[
                    commands.CuySaleItemCreate(
                        category="MACHO", quality="A", units=2, unit_price=Decimal("35.50")
                    )
                ],
            )
            sale_id = commands.create_sale(client, data)

        with Session(engine) as session:
            sale = campo_sales.get_cuy_sale(session, sale_id)
        assert sale is not None
        assert sale.state == "SOLICITADO"
        assert sale.total == Decimal("71.00")
        assert sale.manager_name == "Administración Sitrack"
        assert sale.reservation_state is None and sale.paid_amount is None

        # El mismo comando reenviado no duplica la venta (idempotencia por event_id).
        event = uuid.uuid4()
        entity = uuid.uuid4()
        payload = commands.build_create_payload(data)
        moment = datetime.now(UTC)
        for _ in range(2):
            client.send_command(
                "SALE_CREATE", entity, payload, event_id=event, occurred_at=moment
            )
        with Session(engine) as session:
            sales = campo_sales.list_cuy_sales(session, None)
            assert len([s for s in sales if s.id == entity]) == 1

        with pytest.raises(CampoApiError) as error:
            commands.create_sale(
                client,
                commands.CuySaleCreate(
                    center_id=uuid.uuid4(),
                    mode="DIRECTO",
                    client_name="Cliente Malo",
                    reason="Centro inexistente",
                    items=data.items,
                ),
            )
        assert error.value.code == "NOT_FOUND"
    finally:
        client.close()
        engine.dispose()
