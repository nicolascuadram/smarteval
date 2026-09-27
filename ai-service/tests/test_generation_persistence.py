import pytest
from unittest.mock import MagicMock, patch
from schemas.template_schemas import DocumentoPruebaJSON
from services.generation_tracker import GenerationTracker
from services.template_persistence_service import TemplatePersistenceService


def test_generation_tracker_lifecycle():
    tracker = GenerationTracker(max_history=10)

    # 1. Registrar
    tracker.register_job("job_1", "eval_uuid_123", "DOCUMENTO")
    job = tracker.get_job("job_1")
    assert job is not None
    assert job["status"] == "GENERANDO"
    assert job["ref_evaluacion"] == "eval_uuid_123"

    # 2. Completar
    tracker.complete_job("job_1", "archivo_uuid_456", "Prueba 1.pdf")
    job_completed = tracker.get_job("job_1")
    assert job_completed["status"] == "COMPLETADO"
    assert job_completed["archivo_id"] == "archivo_uuid_456"
    assert job_completed["nombre_archivo"] == "Prueba 1.pdf"

    # 3. Fallar
    tracker.register_job("job_2", "eval_uuid_123", "INSTRUMENTO")
    tracker.fail_job("job_2", "Timeout de inferencia")
    job_failed = tracker.get_job("job_2")
    assert job_failed["status"] == "ERROR"
    assert job_failed["error"] == "Timeout de inferencia"


def test_persist_generated_template():
    mock_supabase = MagicMock()

    # Mock tabla_evaluacion
    mock_eval_table = MagicMock()
    mock_eval_table.select.return_value.eq.return_value.single.return_value.execute.return_value.data = {
        "ref_gestor": "docente_uuid_789"
    }

    # Mock tabla_archivo insert
    mock_archivo_table = MagicMock()
    mock_archivo_table.insert.return_value.execute.return_value.data = [
        {
            "id": "new_archivo_uuid",
            "ref_evaluacion": "eval_uuid_123",
            "ref_gestor": "docente_uuid_789",
            "nombre": "Prueba de Algoritmos.pdf",
            "storage_path": "evaluaciones/eval_uuid_123/123_Prueba_de_Algoritmos.pdf",
            "tipo_documento": "DOCUMENTO",
            "origen": "IA",
            "created_at": "2026-09-26T22:00:00Z",
        }
    ]

    def table_router(table_name):
        if table_name == "tabla_evaluacion":
            return mock_eval_table
        if table_name == "tabla_archivo":
            return mock_archivo_table
        return MagicMock()

    mock_supabase.table.side_effect = table_router

    # Mock storage
    mock_storage_bucket = MagicMock()
    mock_supabase.storage.from_.return_value = mock_storage_bucket

    service = TemplatePersistenceService(bucket_name="material-evaluaciones")

    doc = DocumentoPruebaJSON(
        tipo_plantilla="PRUEBA",
        titulo_documento="Prueba de Algoritmos",
        configuracion_global={"tamano_hoja": "LETTER"},
        bloques=[],
    )

    with patch("services.template_persistence_service.get_supabase_client", return_value=mock_supabase):
        result = service.persist_generated_template(
            eval_id="eval_uuid_123",
            doc=doc,
            tipo_documento="DOCUMENTO",
            ref_gestor=None,
            nombre_docente="Profesor Juan Pérez",
        )

    assert result["id"] == "new_archivo_uuid"
    assert result["nombre"] == "Prueba de Algoritmos.pdf"
    assert "evaluaciones/eval_uuid_123" in result["storage_path"]
    assert mock_storage_bucket.upload.call_count == 2


def test_generation_status_endpoint():
    from starlette.testclient import TestClient
    from main import app
    from services.generation_tracker import generation_tracker

    client = TestClient(app)

    # 1. Caso NOT_FOUND
    res_not_found = client.get("/api/v1/generate/status/unknown_job_999")
    assert res_not_found.status_code == 200
    assert res_not_found.json()["status"] == "NOT_FOUND"

    # 2. Caso registrado y completado
    generation_tracker.register_job("job_status_test", "eval_uuid_abc", "DOCUMENTO")
    res_running = client.get("/api/v1/generate/status/job_status_test")
    assert res_running.status_code == 200
    assert res_running.json()["status"] == "GENERANDO"

    generation_tracker.complete_job("job_status_test", "archivo_123", "Documento_Final.pdf")
    res_completed = client.get("/api/v1/generate/status/job_status_test")
    assert res_completed.status_code == 200
    assert res_completed.json()["status"] == "COMPLETADO"
    assert res_completed.json()["archivo_id"] == "archivo_123"
    assert res_completed.json()["nombre_archivo"] == "Documento_Final.pdf"

