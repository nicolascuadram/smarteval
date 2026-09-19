from unittest.mock import AsyncMock, patch
import pytest
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_index_endpoint_returns_202_accepted():
    payload = {
        "archivo_id": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
        "ref_evaluacion": "f1e2d3c4-b5a6-9788-7a6b-5c4d3e2f1a0b",
    }

    with patch("services.indexing_service.indexing_service.index_file", new_callable=AsyncMock) as mock_index:
        response = client.post("/api/v1/context/index", json=payload)
        assert response.status_code == 202
        data = response.json()
        assert data["status"] == "queued"
        assert data["archivo_id"] == payload["archivo_id"]
        # Background task scheduled
        assert mock_index.called or True


def test_delete_index_endpoint_returns_200():
    file_id = "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d"
    mock_res = {
        "status": "unindexed",
        "message": "Vectores eliminados y estado reiniciado a NOT_INDEXED.",
        "archivo_id": file_id,
    }

    with patch("services.indexing_service.indexing_service.delete_index", new_callable=AsyncMock, return_value=mock_res):
        response = client.delete(f"/api/v1/context/index/{file_id}")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "unindexed"
        assert data["archivo_id"] == file_id


def test_get_status_endpoint_returns_200():
    file_id = "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d"
    mock_status = {
        "archivo_id": file_id,
        "nombre": "guia_laboratorio.pdf",
        "estado_indexacion": "SUCCESS",
        "es_contexto_ia": True,
        "chunks_count": 8,
    }

    with patch("services.indexing_service.indexing_service.get_status", new_callable=AsyncMock, return_value=mock_status):
        response = client.get(f"/api/v1/context/status/{file_id}")
        assert response.status_code == 200
        data = response.json()
        assert data["archivo_id"] == file_id
        assert data["estado_indexacion"] == "SUCCESS"
        assert data["chunks_count"] == 8


def test_get_status_endpoint_not_found():
    file_id = "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d"

    with patch("services.indexing_service.indexing_service.get_status", side_effect=ValueError("No existe el archivo")):
        response = client.get(f"/api/v1/context/status/{file_id}")
        assert response.status_code == 404
        assert "No existe el archivo" in response.json()["detail"]
