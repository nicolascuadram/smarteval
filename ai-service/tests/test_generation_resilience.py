from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from main import app
from openai import (
    APIConnectionError,
    APITimeoutError,
    AuthenticationError,
    RateLimitError,
)
from services.generation_service import generation_service
from services.trace_service import GenerationTracer

client = TestClient(app)


@pytest.mark.asyncio
async def test_generate_template_timeout_handling():
    tracer = GenerationTracer(eval_id="test_timeout", tipo_generacion="EVALUACION")

    with patch("services.generation_service.config_service.get_active_api_key", return_value="fake_sk"), \
         patch("services.generation_service.AsyncOpenAI") as mock_openai_cls:

        mock_client = AsyncMock()
        mock_openai_cls.return_value = mock_client
        mock_client.chat.completions.create.side_effect = APITimeoutError(
            request=MagicMock(),
        )

        with pytest.raises(RuntimeError) as exc_info:
            await generation_service.generate_template(
                tipo_plantilla="PRUEBA",
                system_prompt="System prompt",
                user_prompt="User prompt",
                tracer=tracer,
            )

        assert "tiempo límite" in str(exc_info.value)
        assert tracer.trace_data["error"] is not None
        assert tracer.trace_data["error"]["status_code"] == 504
        assert tracer.trace_data["error"]["error_type"] == "TimeoutError"


@pytest.mark.asyncio
async def test_generate_template_auth_error_handling():
    tracer = GenerationTracer(eval_id="test_auth_error", tipo_generacion="EVALUACION")

    with patch("services.generation_service.config_service.get_active_api_key", return_value="fake_sk"), \
         patch("services.generation_service.AsyncOpenAI") as mock_openai_cls:

        mock_client = AsyncMock()
        mock_openai_cls.return_value = mock_client
        mock_client.chat.completions.create.side_effect = AuthenticationError(
            message="Invalid API Key",
            response=MagicMock(status_code=401),
            body=None,
        )

        with pytest.raises(RuntimeError) as exc_info:
            await generation_service.generate_template(
                tipo_plantilla="PRUEBA",
                system_prompt="System prompt",
                user_prompt="User prompt",
                tracer=tracer,
            )

        assert "Clave de API" in str(exc_info.value) or "inválida" in str(exc_info.value)
        assert tracer.trace_data["error"] is not None
        assert tracer.trace_data["error"]["status_code"] == 401
        assert tracer.trace_data["error"]["error_type"] == "AuthenticationError"


@pytest.mark.asyncio
async def test_generate_template_ratelimit_handling():
    tracer = GenerationTracer(eval_id="test_ratelimit", tipo_generacion="EVALUACION")

    with patch("services.generation_service.config_service.get_active_api_key", return_value="fake_sk"), \
         patch("services.generation_service.AsyncOpenAI") as mock_openai_cls:

        mock_client = AsyncMock()
        mock_openai_cls.return_value = mock_client
        mock_client.chat.completions.create.side_effect = RateLimitError(
            message="Rate limit exceeded",
            response=MagicMock(status_code=429),
            body=None,
        )

        with pytest.raises(RuntimeError) as exc_info:
            await generation_service.generate_template(
                tipo_plantilla="PRUEBA",
                system_prompt="System prompt",
                user_prompt="User prompt",
                tracer=tracer,
            )

        assert "Límite de solicitudes" in str(exc_info.value)
        assert tracer.trace_data["error"] is not None
        assert tracer.trace_data["error"]["status_code"] == 429
        assert tracer.trace_data["error"]["error_type"] == "RateLimitError"


@pytest.mark.asyncio
async def test_generate_template_connection_error_handling():
    tracer = GenerationTracer(eval_id="test_conn_error", tipo_generacion="EVALUACION")

    with patch("services.generation_service.config_service.get_active_api_key", return_value="fake_sk"), \
         patch("services.generation_service.AsyncOpenAI") as mock_openai_cls:

        mock_client = AsyncMock()
        mock_openai_cls.return_value = mock_client
        mock_client.chat.completions.create.side_effect = APIConnectionError(
            message="Connection refused",
            request=MagicMock(),
        )

        with pytest.raises(RuntimeError) as exc_info:
            await generation_service.generate_template(
                tipo_plantilla="PRUEBA",
                system_prompt="System prompt",
                user_prompt="User prompt",
                tracer=tracer,
            )

        assert "conectividad" in str(exc_info.value)
        assert tracer.trace_data["error"] is not None
        assert tracer.trace_data["error"]["status_code"] == 502
        assert tracer.trace_data["error"]["error_type"] == "ConnectionError"
