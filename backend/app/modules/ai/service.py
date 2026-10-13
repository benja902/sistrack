import asyncio
import json
import logging
import re
from decimal import Decimal
from time import perf_counter
from uuid import UUID

from fastapi import BackgroundTasks
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from .audit import write_ai_log
from .client import GeminiClient, is_transient_provider_error, provider_error_code
from .fallback import OUT_OF_DOMAIN, fallback_response, forbidden_question, normalized
from .schemas import DifferenceResponse, QueryResponse, TraceabilityResponse

logger = logging.getLogger(__name__)


def fallback_reason(error: Exception) -> str:
    """Expose only fixed diagnostic codes, never provider messages or credentials."""
    if isinstance(error, TimeoutError):
        return "timeout"
    if isinstance(error, ValidationError):
        return "invalid_response_schema"
    if isinstance(error, ModuleNotFoundError):
        return "sdk_missing"
    code = provider_error_code(error)
    if code is not None:
        return f"provider_http_{code}"
    if is_transient_provider_error(error):
        return "provider_network_error"
    safe_codes = {
        "ai_not_configured",
        "invalid_response_schema",
        "unsupported_evidence",
        "missing_evidence",
        "contradictory_difference",
        "contradictory_state",
        "unsupported_cause",
        "sensitive_response",
    }
    reason = str(error)
    return reason if reason in safe_codes else "provider_error"


def validate_facts(response, context: dict) -> None:
    if isinstance(response, QueryResponse) and response.respuesta == OUT_OF_DOMAIN:
        return
    if not context["evidencia"]:
        raise ValueError("missing_evidence")
    if isinstance(response, DifferenceResponse):
        expected = Decimal(context["diferencia"]) if context["diferencia"] is not None else None
        if response.diferencia != expected:
            raise ValueError("contradictory_difference")
    if (
        isinstance(response, TraceabilityResponse)
        and response.estado_actual != context["estado_actual"]
    ):
        raise ValueError("contradictory_state")
    # Reject common unsupported causal assertions. Recorded observations remain reportable.
    narrative = normalized(
        " ".join(
            str(value)
            for key, value in response.model_dump().items()
            if key not in {"evidencia", "advertencias", "informacion_no_disponible"}
        )
    )
    recorded_texts = [
        normalized(item.split(": ", 1)[1])
        for item in context["evidencia"]
        if item.startswith(("Observación reportada:", "Resolución reportada:", "Evento "))
    ]
    for cause in ("derram", "robo", "evapor", "se perdieron", "se perdio", "perdida", "rotura"):
        if cause in narrative and not any(
            cause in text and text in narrative for text in recorded_texts
        ):
            raise ValueError("unsupported_cause")


def redact_payload(text: str, client: GeminiClient) -> str:
    for secret in (
        client.settings.gemini_api_key,
        client.settings.jwt_secret,
        client.settings.database_url,
    ):
        value = secret.get_secret_value() if hasattr(secret, "get_secret_value") else secret
        if value:
            text = text.replace(value, "[REDACTADO]")
    return re.sub(r"eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+", "[REDACTADO]", text)


async def execute_ai(
    client: GeminiClient,
    context: dict,
    schema: type,
    user_id: UUID,
    context_type: str,
    context_id: UUID,
    rf_code: str,
    question: str = "",
    *,
    background_tasks: BackgroundTasks,
):
    start = perf_counter()
    input_tokens = output_tokens = None
    provider_unavailable = False
    if question and forbidden_question(question):
        response = fallback_response(context, schema, question, unavailable=False)
    else:
        try:
            payload = redact_payload(
                json.dumps(
                    {
                        "operacion": schema.model_fields["tipo"].default,
                        "contexto": context,
                        "pregunta": question,
                    },
                    ensure_ascii=False,
                ),
                client,
            )
            async with asyncio.timeout(client.settings.gemini_timeout_seconds):
                raw, input_tokens, output_tokens = await client.generate(payload, schema)
            if redact_payload(raw, client) != raw:
                raise ValueError("sensitive_response")
            provider_data = json.loads(raw)
            if not isinstance(provider_data, dict):
                raise ValueError("invalid_response_schema")
            # The provider does not author citations; retain only backend facts.
            provider_data["evidencia"] = []
            response = schema.model_validate(provider_data)
            validate_facts(response, context)
            response.fallback_used = False
            response.success = True
            response.provider_available = True
            response.error_code = None
            response.evidencia = (
                []
                if isinstance(response, QueryResponse) and response.respuesta == OUT_OF_DOMAIN
                else context["evidencia"]
            )
            response.informacion_no_disponible = list(
                dict.fromkeys(
                    [
                        *context["informacion_no_disponible"],
                        *response.informacion_no_disponible,
                    ]
                )
            )
            response.advertencias = list(
                dict.fromkeys(
                    [
                        *context["advertencias"],
                        *response.advertencias,
                    ]
                )
            )
            response = schema.model_validate(response.model_dump())
        except Exception as error:
            provider_unavailable = is_transient_provider_error(error)
            error_code = fallback_reason(error)
            logger.warning(
                "ai_provider_fallback reason=%s model=%s latency_ms=%s fallback_used=%s",
                error_code,
                client.settings.gemini_model,
                int((perf_counter() - start) * 1000),
                True,
            )
            response = fallback_response(
                context,
                schema,
                question,
                provider_available=not provider_unavailable and error_code not in {
                    "ai_not_configured", "sdk_missing"
                },
                error_code=error_code,
            )
    # Guard fallback text too, including operational free text that could contain secrets.
    response = schema.model_validate_json(redact_payload(response.model_dump_json(), client))
    fields = {
        "user_id": user_id,
        "rf_code": rf_code,
        "context_type": context_type,
        "context_reference": context_id,
        "model": client.settings.gemini_model,
        "status": "fallback" if response.fallback_used else "success",
        "fallback_used": response.fallback_used,
        "latency_ms": int((perf_counter() - start) * 1000),
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
    }
    background_tasks.add_task(write_ai_log, fields)
    if provider_unavailable:
        return JSONResponse(
            status_code=503,
            content=response.model_dump(mode="json"),
        )
    return response
