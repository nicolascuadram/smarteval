import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from services.retrieval_service import cosine_similarity, apply_mmr, RetrievalService
from services.trace_service import GenerationTracer


def test_cosine_similarity():
    v1 = [1.0, 0.0, 0.0]
    v2 = [1.0, 0.0, 0.0]
    assert pytest.approx(cosine_similarity(v1, v2), 0.001) == 1.0

    v3 = [0.0, 1.0, 0.0]
    assert pytest.approx(cosine_similarity(v1, v3), 0.001) == 0.0

    v4 = [1.0, 1.0, 0.0]
    assert pytest.approx(cosine_similarity(v1, v4), 0.001) == 0.7071


def test_apply_mmr_selects_diverse_chunks():
    # Chunk A: muy relevante para Query (sim 0.95), vector [1.0, 0.0, 0.0]
    # Chunk B: casi idéntico a Chunk A (sim 0.94), vector [0.99, 0.01, 0.0]
    # Chunk C: diferente tema pero aún relevante (sim 0.85), vector [0.0, 1.0, 0.0]

    candidates = [
        {"id": "a", "similarity": 0.95, "content": "Árboles binarios introducción"},
        {"id": "b", "similarity": 0.94, "content": "Árboles binarios concepto idéntico"},
        {"id": "c", "similarity": 0.85, "content": "Grafos y caminos mínimos"},
    ]

    candidate_embeddings = {
        "a": [1.0, 0.0, 0.0],
        "b": [0.99, 0.01, 0.0],
        "c": [0.0, 1.0, 0.0],
    }

    # Con top_k = 2 y lambda = 0.5:
    # Primero se elige 'a' (mayor similitud 0.95).
    # Para el segundo:
    #   'b' tiene sim a query = 0.94, pero sim a 'a' = ~1.0 -> MMR = 0.5*0.94 - 0.5*1.0 = -0.03
    #   'c' tiene sim a query = 0.85, y sim a 'a' = 0.0 -> MMR = 0.5*0.85 - 0.5*0.0 = +0.425
    # Por lo tanto, MMR debe preferir 'c' sobre 'b' para evitar redundancia!
    selected = apply_mmr(candidates, candidate_embeddings, top_k=2, lambda_param=0.5)

    assert len(selected) == 2
    selected_ids = [s["id"] for s in selected]
    assert selected_ids[0] == "a"
    assert selected_ids[1] == "c"  # Prefiere 'c' sobre el clon 'b'


@pytest.mark.asyncio
async def test_retrieve_context_with_mock():
    service = RetrievalService()
    tracer = GenerationTracer(eval_id="eval_1", tipo_generacion="EVALUACION")

    mock_supabase = MagicMock()
    mock_supabase.rpc.return_value.execute.return_value.data = [
        {
            "id": "c1",
            "content": "Contenido prueba 1",
            "similarity": 0.88,
            "metadata": {"nombre_archivo": "test.pdf", "chunk_idx": 0},
        }
    ]

    with patch("services.retrieval_service.get_supabase_client", return_value=mock_supabase):
        with patch("services.retrieval_service.embedding_service.generate_embeddings", new_callable=AsyncMock) as mock_emb:
            mock_emb.return_value = [[0.1] * 1024]
            chunks = await service.retrieve_context(
                ref_evaluacion="eval_1",
                query="Prueba de algoritmos",
                top_k=3,
                tracer=tracer,
            )

    assert len(chunks) == 1
    assert chunks[0]["id"] == "c1"
    assert chunks[0]["nombre_archivo"] == "test.pdf"
    assert "2_recuperacion_rag" in tracer.get_summary()["steps"]
