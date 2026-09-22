import pytest
from services.trace_service import GenerationTracer


def test_generation_tracer_lifecycle():
    tracer = GenerationTracer(eval_id="test_eval_123", tipo_generacion="EVALUACION")

    # Paso 1: Solicitud recibida
    tracer.log_request_received(
        instrucciones="Crear prueba de algoritmos",
        modelo="google/gemini-2.5-flash",
        num_preguntas=3,
        modalidad="MIXTA",
    )

    # Paso 2: RAG
    tracer.log_rag_retrieval(
        query="Algoritmos de ordenamiento",
        embedding_dim=1024,
        raw_candidates_count=10,
        selected_chunks=[
            {"nombre_archivo": "clase1.pdf", "chunk_idx": 1, "similarity": 0.89, "content": "Quicksort es O(n log n)"},
            {"nombre_archivo": "clase2.pdf", "chunk_idx": 4, "similarity": 0.82, "content": "Mergesort es estable"},
        ],
        lambda_param=0.65,
    )

    # Paso 3: Prompts ensamblados
    tracer.log_prompt_assembled(
        system_prompt="Eres un evaluador pedagógico...",
        user_prompt="Genera la prueba con este contexto...",
        schema_name="DocumentoPruebaJSON",
    )

    # Paso 4: Invocación LLM
    tracer.log_llm_execution(
        modelo="google/gemini-2.5-flash",
        latency_sec=2.45,
        prompt_tokens=1200,
        completion_tokens=650,
        total_tokens=1850,
    )

    # Paso 5: Raw response
    tracer.log_raw_response('{"version": 1, "tipo_plantilla": "PRUEBA", "bloques": []}')

    # Paso 6: Validación
    tracer.log_validation_result(
        is_valid=True,
        num_blocks=2,
        block_types=["ENCABEZADO_INSTITUCIONAL", "ITEM_PREGUNTA"],
        puntaje_total="6.0 puntos",
    )

    summary = tracer.get_summary()
    assert summary["eval_id"] == "test_eval_123"
    assert summary["tipo_generacion"] == "EVALUACION"
    assert summary["event_count"] == 6
    assert "1_solicitud_recibida" in summary["steps"]
    assert "2_recuperacion_rag" in summary["steps"]
    assert summary["steps"]["2_recuperacion_rag"]["seleccionados_mmr"] == 2
    assert summary["steps"]["4_invocacion_llm"]["total_tokens"] == 1850
