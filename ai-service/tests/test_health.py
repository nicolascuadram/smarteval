from core.config import settings
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert "version" in data
    assert data["docs"] == "/docs"


def test_health_check():
    response = client.get(f"{settings.API_V1_STR}/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == settings.PROJECT_NAME
    assert data["version"] == settings.VERSION


def test_settings_defaults():
    assert settings.API_V1_STR == "/api/v1"
    assert settings.DEFAULT_MODEL_LLM == "google/gemini-2.5-flash"
    assert settings.DEFAULT_MODEL_EMBEDDING == "openai/text-embedding-3-small"
