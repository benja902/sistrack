import asyncio
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest
from google import genai
from google.genai import types

from app.core.config import Settings
from app.modules.ai import client as ai_client
from app.modules.ai.client import GeminiClient
from app.modules.ai.schemas import DifferenceResponse, QueryResponse, TraceabilityResponse


class ProviderError(Exception):
    def __init__(self, code: int):
        super().__init__(f"provider {code}")
        self.code = code


def sdk_response():
    return SimpleNamespace(
        text="{}",
        usage_metadata=SimpleNamespace(prompt_token_count=10, candidates_token_count=20),
    )


def make_retry_client(generate_content):
    client = GeminiClient(Settings(_env_file=None, GEMINI_API_KEY="mock-key"))
    client._client = MagicMock()
    client._client.aio.aclose = AsyncMock()
    client._client.aio.models.generate_content = generate_content
    return client


@pytest.mark.parametrize("codes", [[503], [503, 503]])
def test_transient_provider_errors_are_retried_until_success(monkeypatch, codes):
    side_effect = [*(ProviderError(code) for code in codes), sdk_response()]
    generate_content = AsyncMock(side_effect=side_effect)
    client = make_retry_client(generate_content)
    monkeypatch.setattr(ai_client.random, "uniform", lambda *_: 1)
    sleep = AsyncMock()
    monkeypatch.setattr(ai_client.asyncio, "sleep", sleep)

    async def run():
        try:
            assert await client.generate("{}", DifferenceResponse) == ("{}", 10, 20)
        finally:
            await client.close()

    asyncio.run(run())
    assert generate_content.await_count == len(codes) + 1
    assert sleep.await_count == len(codes)


def test_network_error_is_retried(monkeypatch):
    generate_content = AsyncMock(side_effect=[httpx.ConnectError("offline"), sdk_response()])
    client = make_retry_client(generate_content)
    monkeypatch.setattr(ai_client.random, "uniform", lambda *_: 1)
    monkeypatch.setattr(ai_client.asyncio, "sleep", AsyncMock())

    async def run():
        try:
            await client.generate("{}", QueryResponse)
        finally:
            await client.close()

    asyncio.run(run())
    assert generate_content.await_count == 2


def test_retry_stops_when_total_budget_cannot_fit_another_attempt(monkeypatch):
    generate_content = AsyncMock(side_effect=ProviderError(503))
    client = make_retry_client(generate_content)
    client.settings.gemini_timeout_seconds = 2
    monkeypatch.setattr(ai_client.random, "uniform", lambda *_: 1)
    sleep = AsyncMock()
    monkeypatch.setattr(ai_client.asyncio, "sleep", sleep)

    async def run():
        try:
            with pytest.raises(ProviderError):
                await client.generate("{}", QueryResponse)
        finally:
            await client.close()

    asyncio.run(run())
    assert generate_content.await_count == 1
    sleep.assert_not_awaited()


def test_transient_provider_errors_stop_after_two_retries(monkeypatch):
    generate_content = AsyncMock(side_effect=[ProviderError(503)] * 3)
    client = make_retry_client(generate_content)
    monkeypatch.setattr(ai_client.random, "uniform", lambda *_: 1)
    sleep = AsyncMock()
    monkeypatch.setattr(ai_client.asyncio, "sleep", sleep)

    async def run():
        try:
            with pytest.raises(ProviderError):
                await client.generate("{}", DifferenceResponse)
        finally:
            await client.close()

    asyncio.run(run())
    assert generate_content.await_count == 3
    assert sleep.await_count == 2


@pytest.mark.parametrize("code", [400, 401, 403])
def test_non_transient_provider_errors_are_not_retried(code):
    generate_content = AsyncMock(side_effect=ProviderError(code))
    client = make_retry_client(generate_content)

    async def run():
        try:
            with pytest.raises(ProviderError):
                await client.generate("{}", DifferenceResponse)
        finally:
            await client.close()

    asyncio.run(run())
    assert generate_content.await_count == 1


@pytest.mark.parametrize("schema", [DifferenceResponse, QueryResponse, TraceabilityResponse])
def test_official_sdk_serializes_structured_output_without_sampling_or_tools(schema):
    requests = []

    def transport(request):
        requests.append(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {"role": "model", "parts": [{"text": "{}"}]},
                        "finishReason": "STOP",
                    }
                ],
                "usageMetadata": {"promptTokenCount": 10, "candidatesTokenCount": 20},
            },
        )

    async def run():
        client = GeminiClient(Settings(_env_file=None, GEMINI_API_KEY="mock-key"))
        client._client = genai.Client(
            api_key="mock-key",
            http_options=types.HttpOptions(
                async_client_args={"transport": httpx.MockTransport(transport)}
            ),
        )
        sdk = client._client
        try:
            assert await client.generate("{}", schema) == ("{}", 10, 20)
            await client.generate("{}", schema)
            assert client._client is sdk
        finally:
            await client.close()
        assert client._client is None

    asyncio.run(run())
    assert len(requests) == 2
    config = requests[0]["generationConfig"]
    assert config["responseMimeType"] == "application/json"
    assert "responseSchema" not in config
    definition = config["responseJsonSchema"]
    assert definition["additionalProperties"] is False
    backend_fields = {"evidencia", "fallback_used", "success", "provider_available", "error_code"}
    assert not backend_fields.intersection(definition["properties"])
    assert definition["properties"]["tipo"]["enum"] == [schema.model_fields["tipo"].default]
    assert "const" not in definition["properties"]["tipo"]
    assert "tipo" in definition["required"]
    # Adapting the wire schema must not weaken local Pydantic validation.
    assert "const" in schema.model_json_schema()["properties"]["tipo"]
    assert "additional_properties" not in json.dumps(config)
    assert not {"temperature", "topP", "topK"}.intersection(config)
    assert "tools" not in requests[0]
    assert "systemInstruction" in requests[0]
    assert "mock-key" not in json.dumps(requests[0])
