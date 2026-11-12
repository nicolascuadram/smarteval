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


@pytest.mark.asyncio
async def test_cancel_generation_active_job():
    import asyncio
    from services.generation_tracker import generation_tracker

    job_id = "test_cancel_123"
    generation_tracker.register_job(job_id, "eval-test-uuid", "EVALUACION")

    # Crear una tarea asyncio simulada que duerme
    async def dummy_coro():
        await asyncio.sleep(10)

    task = asyncio.create_task(dummy_coro())
    generation_tracker.register_task(job_id, task)

    # Invocar endpoint de cancelación
    response = client.post(f"/api/v1/generate/cancel/{job_id}")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["status"] == "CANCELADO"
    assert data["job_id"] == job_id

    # Verificar que la tarea asyncio fue cancelada o está en proceso de cancelación
    assert task.cancelling() > 0 or task.cancelled()
    try:
        await task
    except asyncio.CancelledError:
        pass
    assert task.cancelled()

    # Verificar estado en tracker
    job = generation_tracker.get_job(job_id)
    assert job is not None
    assert job["status"] == "CANCELADO"


def test_cancel_generation_not_found():
    response = client.post("/api/v1/generate/cancel/job_inexistente_999")
    assert response.status_code == 404


def test_cancel_generation_already_completed():
    from services.generation_tracker import generation_tracker

    job_id = "test_already_done_456"
    generation_tracker.register_job(job_id, "eval-test-uuid", "EVALUACION")
    generation_tracker.complete_job(job_id, "archivo-123", "Prueba Final.pdf")

    response = client.post(f"/api/v1/generate/cancel/{job_id}")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["status"] == "COMPLETADO"

