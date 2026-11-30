"""HTTP client for the field system's API (SITRAP), used for the ADMIN actions of administration.

Reading goes through the admin_read views. Writing never touches field tables: it asks field's
own API to run the action, so its rules, history, audit trail and notices apply (see
docs/por-que-escribir-por-la-api-de-campo.md).

Field authenticates with a Django session cookie plus a CSRF token, not with tokens. This client
does what a browser would do: it logs in once with a dedicated ADMIN account, keeps the cookies,
registers one device, and sends every action as a command with a fresh event_id. When the session
expires it logs in again once and retries.
"""

import threading
import uuid
from datetime import UTC, datetime
from functools import lru_cache
from typing import Any
from urllib.parse import urlsplit

import httpx

from app.core.config import get_settings

DEVICE_NAME = "Administración Sitrack"
SALES_COMMANDS_PATH = "/api/v1/cuyes/sales/commands"
RETRY_CODES = {"SESSION_EXPIRED", "CSRF_FAILED"}


class CampoApiNotConfiguredError(RuntimeError):
    pass


class CampoApiError(Exception):
    """Field answered with an error or could not be reached (status 0)."""

    def __init__(
        self,
        status: int,
        code: str,
        message: str,
        field_errors: dict[str, Any] | None = None,
        retryable: bool = False,
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.field_errors = field_errors or {}
        self.retryable = retryable


def _error_from(response: httpx.Response) -> CampoApiError:
    try:
        body = response.json()
    except ValueError:
        body = {}
    if isinstance(body, dict) and isinstance(body.get("error"), dict):
        body = body["error"]  # a rejected command comes back as an operation receipt
    if isinstance(body, dict) and "code" in body:
        return CampoApiError(
            response.status_code,
            str(body["code"]),
            str(body.get("message", "Campo rechazó la acción.")),
            body.get("field_errors") if isinstance(body.get("field_errors"), dict) else {},
            bool(body.get("retryable", False)),
        )
    return CampoApiError(
        response.status_code,
        "CAMPO_UNEXPECTED_RESPONSE",
        f"Campo respondió con estado {response.status_code}.",
    )


class CampoApiClient:
    def __init__(
        self,
        base_url: str,
        username: str,
        password: str,
        device_id: uuid.UUID,
        *,
        transport: httpx.BaseTransport | None = None,
        timeout: float = 15.0,
    ) -> None:
        parts = urlsplit(base_url)
        self._origin = f"{parts.scheme}://{parts.netloc}"
        self._username = username
        self._password = password
        self._device_id = device_id
        self._lock = threading.RLock()
        self._logged_in = False
        self._http = httpx.Client(
            base_url=self._origin, transport=transport, timeout=timeout, follow_redirects=False
        )

    def close(self) -> None:
        self._http.close()

    def _headers(self) -> dict[str, str]:
        headers = {"Origin": self._origin, "Referer": f"{self._origin}/"}
        token = self._http.cookies.get("csrftoken")
        if token:
            headers["X-CSRFToken"] = token
        return headers

    def _send(self, method: str, path: str, json: dict[str, Any] | None = None) -> httpx.Response:
        try:
            return self._http.request(method, path, json=json, headers=self._headers())
        except httpx.HTTPError as error:
            raise CampoApiError(
                0, "CAMPO_UNREACHABLE", "No se pudo conectar con el sistema de campo."
            ) from error

    def _login(self) -> None:
        self._http.cookies.clear()
        csrf = self._send("GET", "/api/v1/auth/csrf")
        if csrf.status_code != 200:
            raise _error_from(csrf)
        login = self._send(
            "POST",
            "/api/v1/auth/login",
            {"username": self._username, "password": self._password},
        )
        if login.status_code != 200:
            raise _error_from(login)
        device = self._send(
            "POST", "/api/v1/devices", {"id": str(self._device_id), "name": DEVICE_NAME}
        )
        if device.status_code != 200:
            raise _error_from(device)
        self._logged_in = True

    def _request(
        self, method: str, path: str, json: dict[str, Any] | None = None
    ) -> httpx.Response:
        with self._lock:
            if not self._logged_in:
                self._login()
            response = self._send(method, path, json)
            if response.status_code in (401, 403):
                error = _error_from(response)
                if error.code in RETRY_CODES:
                    self._login()
                    response = self._send(method, path, json)
            return response

    def send_command(
        self,
        command_type: str,
        entity_id: uuid.UUID,
        payload: dict[str, Any],
        *,
        expected_version: int | None = None,
        event_id: uuid.UUID | None = None,
        occurred_at: datetime | None = None,
    ) -> dict[str, Any]:
        """Runs one sale command in field and returns its `result`.

        Raises CampoApiError on rejection. To retry safely, send the identical command again: same
        event_id, occurred_at and payload. Field then returns the first answer instead of repeating
        the action (its idempotency fingerprint covers the whole envelope).
        """
        envelope: dict[str, Any] = {
            "event_id": str(event_id or uuid.uuid4()),
            "device_id": str(self._device_id),
            "type": command_type,
            "entity_id": str(entity_id),
            "occurred_at": (occurred_at or datetime.now(UTC)).isoformat(),
            "payload": payload,
        }
        if expected_version is not None:
            envelope["expected_version"] = expected_version
        response = self._request("POST", SALES_COMMANDS_PATH, envelope)
        if response.status_code != 200:
            raise _error_from(response)
        body = response.json()
        if body.get("status") == "RECHAZADA" and isinstance(body.get("error"), dict):
            error = body["error"]
            raise CampoApiError(
                response.status_code,
                str(error.get("code", "RECHAZADA")),
                str(error.get("message", "Campo rechazó la acción.")),
                error.get("field_errors") if isinstance(error.get("field_errors"), dict) else {},
            )
        result = body.get("result")
        return result if isinstance(result, dict) else {}


@lru_cache(maxsize=1)
def get_campo_api_client() -> CampoApiClient:
    settings = get_settings()
    if not (
        settings.campo_api_url and settings.campo_api_username and settings.campo_api_password
    ):
        raise CampoApiNotConfiguredError(
            "La conexión con la API de campo no está configurada."
        )
    return CampoApiClient(
        settings.campo_api_url,
        settings.campo_api_username,
        settings.campo_api_password.get_secret_value(),
        settings.campo_api_device_id,
    )


def reset_campo_api_client() -> None:
    if get_campo_api_client.cache_info().currsize:
        get_campo_api_client().close()
    get_campo_api_client.cache_clear()
