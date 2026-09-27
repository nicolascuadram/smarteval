import json
from pathlib import Path
import pytest
from services.trace_service import GenerationTracer


def test_trace_persistence_success(tmp_path: Path):
    tracer = GenerationTracer(eval_id="eval_test_persist", tipo_generacion="EVALUACION")

    tracer.log_request_received(
        instrucciones="Crear prueba de redes",
        modelo="google/gemini-2.5-flash",
        num_preguntas=4,
        modalidad="DESARROLLO",
    )

    tracer.log_rag_retrieval(
        query="Modelo OSI y TCP/IP",
        embedding_dim=1536,
        raw_candidates_count=5,
        selected_chunks=[
            {
                "nombre_archivo": "redes_capitulo1.pdf",
                "chunk_idx": 2,
                "similarity": 0.92,
                "content": "La capa de transporte segmenta datos y proporciona control de flujo con TCP.",
            }
        ],
        lambda_param=0.65,
    )

    tracer.log_prompt_assembled(
        system_prompt="Eres un evaluador pedagógico experto.",
        user_prompt="Genera una prueba sobre la capa de transporte según el contexto.",
        schema_name="DocumentoPruebaJSON",
    )

    tracer.log_llm_execution(
        modelo="google/gemini-2.5-flash",
        latency_sec=3.14,
        prompt_tokens=850,
        completion_tokens=420,
        total_tokens=1270,
    )

    raw_response = '{"version": 1, "tipo_plantilla": "PRUEBA", "bloques": []}'
    tracer.log_raw_response(raw_response)

    tracer.log_validation_result(
        is_valid=True,
        num_blocks=3,
        block_types=["ENCABEZADO_INSTITUCIONAL", "INSTRUCCIONES_GENERALES", "ITEM_PREGUNTA"],
        puntaje_total="10.0 puntos",
    )

    # Persistir en directorio temporal
    saved_paths = tracer.save_trace_to_disk(status="EXITOSO", output_dir=str(tmp_path))

    assert "json_path" in saved_paths
    assert "md_path" in saved_paths

    json_path = Path(saved_paths["json_path"])
    md_path = Path(saved_paths["md_path"])

    assert json_path.exists()
    assert md_path.exists()
    assert json_path.name.endswith(".json")
    assert md_path.name.endswith(".md")
    assert "EVALUACION" in json_path.name

    # Verificar contenido JSON
    with open(json_path, "r", encoding="utf-8") as f:
        trace_data = json.load(f)

    assert trace_data["metadata"]["eval_id"] == "eval_test_persist"
    assert trace_data["metadata"]["estado_final"] == "EXITOSO"
    assert trace_data["steps"]["3_prompt_ensamblado"]["system_prompt"] == "Eres un evaluador pedagógico experto."
    assert "La capa de transporte" in trace_data["steps"]["2_recuperacion_rag"]["chunks"][0]["content"]
    assert trace_data["steps"]["5_respuesta_raw"]["length"] == len(raw_response)

    # Verificar contenido Markdown
    md_content = md_path.read_text(encoding="utf-8")
    assert "Bitácora de Generación IA" in md_content
    assert "eval_test_persist" in md_content
    assert "La capa de transporte segmenta datos" in md_content
    assert "Eres un evaluador pedagógico experto." in md_content
    assert "DocumentoPruebaJSON" in md_content
    assert "3.14 segundos" in md_content


def test_trace_persistence_error(tmp_path: Path):
    tracer = GenerationTracer(eval_id="eval_test_error", tipo_generacion="INSTRUMENTO")

    tracer.log_request_received(
        instrucciones="Generar rúbrica de laboratorio",
        modelo="google/gemini-2.5-flash",
    )

    tracer.log_error(
        error_type="TimeoutError",
        message="Gateway Timeout: OpenRouter no respondió dentro de 120s.",
        status_code=504,
    )

    saved_paths = tracer.save_trace_to_disk(status="ERROR", output_dir=str(tmp_path))

    json_path = Path(saved_paths["json_path"])
    md_path = Path(saved_paths["md_path"])

    assert json_path.exists()
    assert md_path.exists()
    assert "ERROR" in json_path.name

    # Verificar JSON
    with open(json_path, "r", encoding="utf-8") as f:
        trace_data = json.load(f)

    assert trace_data["metadata"]["estado_final"] == "ERROR"
    assert trace_data["error"] is not None
    assert trace_data["error"]["error_type"] == "TimeoutError"
    assert "120s" in trace_data["error"]["message"]

    # Verificar Markdown
    md_content = md_path.read_text(encoding="utf-8")
    assert "ERROR" in md_content
    assert "Gateway Timeout" in md_content
    assert "TimeoutError" in md_content
