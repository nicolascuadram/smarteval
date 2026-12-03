from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from main import app
from services.config_service import mask_api_key

client = TestClient(app)

TEST_INTERNAL_ADMIN_KEY = "test-internal-admin-key-smarteval"
ADMIN_HEADERS = {"X-Internal-Admin-Key": TEST_INTERNAL_ADMIN_KEY}


@pytest.fixture(autouse=True)
def mock_internal_admin_key():
    with patch("api.v1.admin.settings.INTERNAL_ADMIN_KEY", TEST_INTERNAL_ADMIN_KEY):
        yield


@pytest.mark.parametrize(
    ("method", "path", "payload"),
    [
        ("GET", "/api/v1/admin/config", None),
        ("PUT", "/api/v1/admin/config", {"modelo_embedding": "x"}),
        ("POST", "/api/v1/admin/validate-key", {"api_key": "sk-or-v1-test"}),
        ("POST", "/api/v1/admin/probe-embedding", {"model_id": "liquid/lfm-2.5-embedding-350m"}),
        ("POST", "/api/v1/admin/migrate-dimension", {"new_dimension": 1024}),
        ("GET", "/api/v1/admin/openrouter-catalog", None),
    ],
)
def test_admin_endpoints_reject_missing_internal_key(method, path, payload):
    response = client.request(method, path, json=payload)
    assert response.status_code == 401


@pytest.mark.parametrize(
    ("method", "path", "payload"),
    [
        ("GET", "/api/v1/admin/config", None),
        ("PUT", "/api/v1/admin/config", {"modelo_embedding": "x"}),
        ("POST", "/api/v1/admin/validate-key", {"api_key": "sk-or-v1-test"}),
        ("POST", "/api/v1/admin/probe-embedding", {"model_id": "liquid/lfm-2.5-embedding-350m"}),
        ("POST", "/api/v1/admin/migrate-dimension", {"new_dimension": 1024}),
        ("GET", "/api/v1/admin/openrouter-catalog", None),
    ],
)
def test_admin_endpoints_reject_invalid_internal_key(method, path, payload):
    response = client.request(
        method,
        path,
        json=payload,
        headers={"X-Internal-Admin-Key": "wrong-admin-key"},
    )
    assert response.status_code == 403


def test_admin_endpoints_fail_closed_when_keys_unconfigured():
    with patch("api.v1.admin.settings.INTERNAL_ADMIN_KEY", ""):
        with patch("api.v1.admin.settings.SUPABASE_SERVICE_ROLE_KEY", ""):
            response = client.get(
                "/api/v1/admin/config",
                headers=ADMIN_HEADERS,
            )
            assert response.status_code == 403


def test_mask_api_key_helper():
    assert mask_api_key(None) == ""
    assert mask_api_key("") == ""
    assert mask_api_key("12345") == "••••••••"
    assert mask_api_key("sk-or-v1-abcdefghijklmnopqrstuvwxyz1234") == "sk-or-••••••••1234"


def test_get_config_returns_sanitized():
    response = client.get("/api/v1/admin/config", headers=ADMIN_HEADERS)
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
        response = client.put("/api/v1/admin/config", json=new_data, headers=ADMIN_HEADERS)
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
        response = client.post(
            "/api/v1/admin/validate-key",
            json={"api_key": "sk-or-v1-validkey1234"},
            headers=ADMIN_HEADERS,
        )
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
        response = client.post(
            "/api/v1/admin/validate-key",
            json={"api_key": "sk-or-v1-badkey"},
            headers=ADMIN_HEADERS,
        )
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
                    headers=ADMIN_HEADERS,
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

        response = client.post(
            "/api/v1/admin/migrate-dimension",
            json={"new_dimension": 1024},
            headers=ADMIN_HEADERS,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "success"
        assert data["new_dimension"] == 1024


@pytest.mark.parametrize("high_dim", [2048, 3072, 4096, 16000])
def test_migrate_dimension_high_dimensions(high_dim):
    with patch("api.v1.admin.get_supabase_client") as mock_client:
        mock_rpc = MagicMock()
        mock_rpc.execute.return_value = MagicMock(data=None)
        mock_client.return_value.rpc.return_value = mock_rpc

        response = client.post(
            "/api/v1/admin/migrate-dimension",
            json={"new_dimension": high_dim},
            headers=ADMIN_HEADERS,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "success"
        assert data["new_dimension"] == high_dim
        mock_client.return_value.rpc.assert_called_with(
            "cambiar_dimension_embeddings",
            {"nueva_dimension": high_dim},
        )


def test_migrate_dimension_exceeds_max_limit():
    response = client.post(
        "/api/v1/admin/migrate-dimension",
        json={"new_dimension": 16001},
        headers=ADMIN_HEADERS,
    )
    assert response.status_code == 422


def test_migrate_dimension_below_min_limit():
    response = client.post(
        "/api/v1/admin/migrate-dimension",
        json={"new_dimension": 64},
        headers=ADMIN_HEADERS,
    )
    assert response.status_code == 422


def test_probe_embedding_high_dimension_nemotron():
    with patch("services.config_service.config_service.get_active_api_key", return_value="dummy-key"):
        with patch("services.config_service.config_service.get_embedding_dimension", return_value=1536):
            with patch("openai.resources.embeddings.AsyncEmbeddings.create", side_effect=Exception("No credits")):
                response = client.post(
                    "/api/v1/admin/probe-embedding",
                    json={"model_id": "nvidia/nemotron-3-embed-1b"},
                    headers=ADMIN_HEADERS,
                )
                assert response.status_code == 200
                data = response.json()
                assert data["model_id"] == "nvidia/nemotron-3-embed-1b"
                assert data["detected_dimension"] == 2048
                assert data["current_db_dimension"] == 1536
                assert data["is_compatible"] is False
                assert data["source"] == "known_registry"


def test_openrouter_catalog_fallback_on_network_error():
    # Cuando httpx falla, debe entregar el catálogo de contingencia
    with patch("httpx.AsyncClient.get", side_effect=Exception("Connection refused")):
        response = client.get(
            "/api/v1/admin/openrouter-catalog?force_refresh=true",
            headers=ADMIN_HEADERS,
        )
        assert response.status_code == 200
        data = response.json()
        assert "models" in data
        assert data["cached"] is True
        assert "error" in data
        models = data["models"]
        # Debe contener al menos un LLM, un VLM y un modelo de embedding
        assert any(m.get("is_vision") for m in models)
        assert any(m.get("is_embedding") for m in models)


def test_openrouter_catalog_authenticated_parallel():
    import httpx

    def mock_get(url, *args, **kwargs):
        headers = kwargs.get("headers", {})
        assert headers.get("Authorization") == "Bearer dummy-test-key"

        mock_resp = MagicMock(spec=httpx.Response)
        mock_resp.status_code = 200

        if "embeddings/models" in url:
            mock_resp.json.return_value = {
                "data": [
                    {
                        "id": "openai/text-embedding-3-small",
                        "name": "Text Embedding 3 Small",
                        "description": "OpenAI Embeddings",
                        "pricing": {"prompt": 0.00002, "completion": 0},
                        "architecture": {"output_modalities": ["embeddings"]},
                    }
                ]
            }
        else:
            mock_resp.json.return_value = {
                "data": [
                    {
                        "id": "anthropic/claude-3-opus",
                        "name": "Claude 3 Opus",
                        "description": "Multimodal LLM",
                        "pricing": {"prompt": 0.000015, "completion": 0.000075},
                        "architecture": {
                            "input_modalities": ["text", "image"],
                            "output_modalities": ["text"],
                        },
                    }
                ]
            }
        return mock_resp

    with patch("services.config_service.config_service.get_active_api_key", return_value="dummy-test-key"):
        with patch("httpx.AsyncClient.get", side_effect=mock_get):
            response = client.get(
                "/api/v1/admin/openrouter-catalog?force_refresh=true",
                headers=ADMIN_HEADERS,
            )
            assert response.status_code == 200
            data = response.json()
            assert data["cached"] is False
            models = data["models"]
            ids = [m["id"] for m in models]
            assert "anthropic/claude-3-opus" in ids
            assert "openai/text-embedding-3-small" in ids

            claude = next(m for m in models if m["id"] == "anthropic/claude-3-opus")
            assert claude["is_vision"] is True
            assert claude["is_embedding"] is False

            emb = next(m for m in models if m["id"] == "openai/text-embedding-3-small")
            assert emb["is_embedding"] is True


