import asyncio
import logging
import random
from time import perf_counter
from typing import Any

import httpx
from pydantic import BaseModel

from app.core.config import Settings

from .prompts import SYSTEM_PROMPT

logger = logging.getLogger(__name__)
TRANSIENT_PROVIDER_CODES = frozenset({408, 429, 500, 502, 503, 504})
MAX_ATTEMPTS = 3
MIN_RETRY_BUDGET_SECONDS = 2


def provider_error_code(error: Exception) -> int | None:
    code = getattr(error, "code", None)
    if isinstance(code, int):
        return code
    status_code = getattr(error, "status_code", None)
    return status_code if isinstance(status_code, int) else None


def is_transient_provider_error(error: Exception) -> bool:
    return provider_error_code(error) in TRANSIENT_PROVIDER_CODES or isinstance(
        error, (httpx.TransportError, ConnectionError, TimeoutError)
    )


def gemini_response_schema(schema: type[BaseModel]) -> dict:
    """Normalize single-value literals to enum, explicitly supported by Gemini."""
    definition = schema.model_json_schema()
    # These fields describe backend execution; the model must not decide their values.
    for name in ("evidencia", "fallback_used", "success", "provider_available", "error_code"):
        definition["properties"].pop(name, None)
        if name in definition["required"]:
            definition["required"].remove(name)
    for name, field in definition.get("properties", {}).items():
        if "const" in field:
            field["enum"] = [field.pop("const")]
            if name not in definition["required"]:
                definition["required"].append(name)
    return definition


class GeminiClient:
    """One lazily initialized SDK client per FastAPI application, never per endpoint."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self._client: Any = None

    async def generate(
        self, payload: str, schema: type[BaseModel]
    ) -> tuple[str, int | None, int | None]:
        if not self.settings.gemini_api_key or not self.settings.gemini_api_key.get_secret_value():
            raise RuntimeError("ai_not_configured")
        from google import genai
        from google.genai import types

        if self._client is None:
            self._client = genai.Client(
                api_key=self.settings.gemini_api_key.get_secret_value(),
                http_options=types.HttpOptions(
                    timeout=int(self.settings.gemini_timeout_seconds * 1000),
                    retry_options=types.HttpRetryOptions(attempts=1),
                ),
            )
        config = types.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            response_mime_type="application/json",
            # Keep JSON Schema keywords intact instead of converting them to
            # the legacy responseSchema protobuf (which rejects additional_properties).
            response_json_schema=gemini_response_schema(schema),
            max_output_tokens=2048,
        )
        loop = asyncio.get_running_loop()
        deadline = loop.time() + self.settings.gemini_timeout_seconds
        for attempt in range(1, MAX_ATTEMPTS + 1):
            started = perf_counter()
            try:
                response = await self._client.aio.models.generate_content(
                    model=self.settings.gemini_model,
                    contents=payload,
                    config=config,
                )
                break
            except Exception as error:
                code = provider_error_code(error)
                latency_ms = int((perf_counter() - started) * 1000)
                logger.warning(
                    "ai_provider_attempt attempt=%s error_code=%s model=%s latency_ms=%s "
                    "fallback_used=%s",
                    attempt,
                    code or "provider_error",
                    self.settings.gemini_model,
                    latency_ms,
                    False,
                )
                if not is_transient_provider_error(error) or attempt == MAX_ATTEMPTS:
                    raise
                delay = random.uniform(1, 2) * (2 ** (attempt - 1))
                if deadline - loop.time() < delay + MIN_RETRY_BUDGET_SECONDS:
                    raise
                await asyncio.sleep(delay)
        usage = response.usage_metadata
        return (
            response.text or "",
            usage.prompt_token_count if usage else None,
            usage.candidates_token_count if usage else None,
        )

    async def close(self) -> None:
        if self._client is not None:
            await self._client.aio.aclose()
            self._client.close()
            self._client = None
