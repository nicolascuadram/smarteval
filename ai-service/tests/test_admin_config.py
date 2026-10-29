from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from main import app
from services.config_service import mask_api_key

client = TestClient(app)


def test_mask_api_key_helper():
    assert mask_api_key(None) == ""
    assert mask_api_key("") == ""
    assert mask_api_key("12345") == "••••••••"
    assert mask_api_key("sk-or-v1-abcdefghijklmnopqrstuvwxyz1234") == "sk-or-••••••••1234"


def test_get_config_returns_sanitized():
    response = client.get("/api/v1/admin/config")
    assert response.status_code == 200
    data = response.json()
    assert "has_api_key" in data
    assert "modelo_embedding" in data
    assert "dimension_embedding" in data
    assert "modelo_llm_defecto" in data
    assert "modelos_llm_disponibles" in data
    # No debe exponer la clave cruda
    assert "openrouter_api_key" not in data or data.get("openrouter_api_key") is None


def test_put_config_updates_settings():
    new_data = {
        "modelo_embedding": "liquid/lfm-2.5-embedding-350m",
        "dimension_embedding": 1024,
        "modelo_llm_defecto": "deepseek/deepseek-v4-flash:free",
    }
    with patch("services.config_service.config_service.update_config") as mock_update:
        mock_update.return_value = {
            "id": 1,
            "has_api_key": True,
            "openrouter_api_key_masked": "sk-or-••••••••1234",
            "modelo_embedding": "liquid/lfm-2.5-embedding-350m",
            "dimension_dimension": 1024,
            "modelo_llm_defecto": "deepseek/deepseek-v4-flash:free",
        }
        response = client.put("/api/v1/admin/config", json=new_data)
        assert response.status_code == 200
        assert mock_update.called


@pytest.mark.asyncio
async def test_validate_key_valid():
    fake_response = MagicMock()
    fake_response.status_code = 200
    fake_response.json.return_value = {
        "data": {
            "label": "My Key",
            "usage": 0.05,
            "limit": 10.0,
            "is_free_tier": True,
            "rate_limit": {"requests": 20, "interval": "10s"},
        }
    }

    with patch("httpx.AsyncClient.get", new_callable=AsyncMock, return_value=fake_response):
        response = client.post("/api/v1/admin/validate-key", json={"api_key": "sk-or-v1-validkey1234"})
        assert response.status_code == 200
        data = response.json()
        assert data["valid"] is True
        assert data["label"] == "My Key"
        assert data["is_free_tier"] is True


@pytest.mark.asyncio
async def test_validate_key_invalid():
    fake_response = MagicMock()
    fake_response.status_code = 401
    fake_response.text = "Unauthorized"

    with patch("httpx.AsyncClient.get", new_callable=AsyncMock, return_value=fake_response):
        response = client.post("/api/v1/admin/validate-key", json={"api_key": "sk-or-v1-badkey"})
        assert response.status_code == 200
        data = response.json()
        assert data["valid"] is False


def test_probe_embedding_known_registry():
    # Para liquid/lfm-2.5-embedding-350m debe resolver 1024 dimensiones
    with patch("services.config_service.config_service.get_active_api_key", return_value="dummy-key"):
        with patch("services.config_service.config_service.get_embedding_dimension", return_value=1536):
            # Simular que la llamada en vivo arroja excepción (ej. sin créditos) para testear fallback a catálogo
            with patch("openai.resources.embeddings.AsyncEmbeddings.create", side_effect=Exception("No credits")):
                response = client.post(
                    "/api/v1/admin/probe-embedding",
                    json={"model_id": "liquid/lfm-2.5-embedding-350m"},
                )
                assert response.status_code == 200
                data = response.json()
                assert data["model_id"] == "liquid/lfm-2.5-embedding-350m"
                assert data["detected_dimension"] == 1024
                assert data["current_db_dimension"] == 1536
                assert data["is_compatible"] is False
                assert data["source"] == "known_registry"


def test_migrate_dimension():
    with patch("api.v1.admin.get_supabase_client") as mock_client:
        mock_rpc = MagicMock()
        mock_rpc.execute.return_value = MagicMock(data=None)
        mock_client.return_value.rpc.return_value = mock_rpc

        response = client.post("/api/v1/admin/migrate-dimension", json={"new_dimension": 1024})
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "success"
        assert data["new_dimension"] == 1024

