from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from services.retrieval_service import RetrievalService, apply_mmr, cosine_similarity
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


@pytest.mark.asyncio
async def test_retrieve_context_small_to_big_and_deduplication():
    service = RetrievalService()
    tracer = GenerationTracer(eval_id="eval_2", tipo_generacion="EVALUACION")

    parent_text = (
        "El protocolo TCP garantiza entrega confiable mediante números de secuencia, "
        "acuse de recibo y retransmisión por temporización. Por el contrario, UDP es no orientado a conexión."
    )

    mock_supabase = MagicMock()
    # Retornamos dos child chunks con el mismo parent_id (deben deduplicarse en uno solo con parent_text)
    # y un tercer chunk de otra sección
    mock_supabase.rpc.return_value.execute.return_value.data = [
        {
            "id": "child_1",
            "content": "[Doc: redes.pdf | Pág: 1] TCP garantiza entrega confiable...",
            "similarity": 0.92,
            "metadata": {
                "nombre_archivo": "redes.pdf",
                "parent_id": "parent_tcp_1",
                "parent_content": parent_text,
                "page_number": 1,
                "chunk_idx": 0,
            },
        },
        {
            "id": "child_2",
            "content": "[Doc: redes.pdf | Pág: 1] Por el contrario, UDP es no orientado...",
            "similarity": 0.89,
            "metadata": {
                "nombre_archivo": "redes.pdf",
                "parent_id": "parent_tcp_1",
                "parent_content": parent_text,
                "page_number": 1,
                "chunk_idx": 1,
            },
        },
        {
            "id": "child_3",
            "content": "[Doc: redes.pdf | Pág: 2] Capa de Aplicación DNS...",
            "similarity": 0.81,
            "metadata": {
                "nombre_archivo": "redes.pdf",
                "parent_id": "parent_dns_2",
                "parent_content": "Capa de Aplicación DNS y resolución de nombres jerárquicos.",
                "page_number": 2,
                "chunk_idx": 2,
            },
        },
    ]

    with patch("services.retrieval_service.get_supabase_client", return_value=mock_supabase):
        with patch("services.retrieval_service.embedding_service.generate_embeddings", new_callable=AsyncMock) as mock_emb:
            mock_emb.return_value = [[0.1] * 1024]
            chunks = await service.retrieve_context(
                ref_evaluacion="eval_2",
                query="Crea 6 preguntas",  # Query procedural
                top_k=5,
                tracer=tracer,
                contexto_adicional={"nombre_curso": "Redes de Computadores"},
            )

    # Debe haber deduplicado child_1 y child_2 porque comparten 'parent_tcp_1'
    assert len(chunks) == 2
    # El contenido devuelto debe ser el parent_content completo (Small-to-Big)
    assert chunks[0]["content"] == parent_text
    assert chunks[0]["id"] == "child_1"
    assert chunks[1]["content"] == "Capa de Aplicación DNS y resolución de nombres jerárquicos."

    # Validar que en la llamada a generate_embeddings se envió la query transformada
    mock_emb.assert_called_once()
    called_query = mock_emb.call_args[0][0][0]
    assert "Redes de Computadores" in called_query
    assert "6" not in called_query


@pytest.mark.asyncio
async def test_retrieve_context_with_archivos_ids_filter():
    service = RetrievalService()
    tracer = GenerationTracer(eval_id="eval_filter", tipo_generacion="EVALUACION")

    mock_supabase = MagicMock()
    mock_supabase.rpc.return_value.execute.return_value.data = [
        {
            "id": "c_filtered",
            "content": "Contenido archivo seleccionado",
            "similarity": 0.95,
            "metadata": {"nombre_archivo": "apunte.pdf", "chunk_idx": 0},
        }
    ]

    selected_files = ["file-uuid-1", "file-uuid-2"]

    with patch("services.retrieval_service.get_supabase_client", return_value=mock_supabase):
        with patch("services.retrieval_service.embedding_service.generate_embeddings", new_callable=AsyncMock) as mock_emb:
            mock_emb.return_value = [[0.1] * 1024]
            chunks = await service.retrieve_context(
                ref_evaluacion="eval_filter",
                query="Algoritmos de ordenamiento",
                top_k=3,
                tracer=tracer,
                archivos_ids=selected_files,
            )

    # Verifica que match_documents_hybrid fue llamado con archivos_filter
    mock_supabase.rpc.assert_called_once()
    rpc_name = mock_supabase.rpc.call_args[0][0]
    rpc_params = mock_supabase.rpc.call_args[0][1]

    assert rpc_name == "match_documents_hybrid"
    assert rpc_params["archivos_filter"] == selected_files
    assert len(chunks) == 1
    assert chunks[0]["id"] == "c_filtered"


@pytest.mark.asyncio
async def test_retrieve_context_empty_archivos_ids_omits_search():
    service = RetrievalService()
    tracer = GenerationTracer(eval_id="eval_empty", tipo_generacion="EVALUACION")

    mock_supabase = MagicMock()

    # Si archivos_ids es una lista vacía, no debe llamar a Supabase ni a embeddings
    with patch("services.retrieval_service.get_supabase_client", return_value=mock_supabase):
        with patch("services.retrieval_service.embedding_service.generate_embeddings", new_callable=AsyncMock) as mock_emb:
            chunks = await service.retrieve_context(
                ref_evaluacion="eval_empty",
                query="Algoritmos de ordenamiento",
                archivos_ids=[],
                tracer=tracer,
            )

    assert chunks == []
    mock_supabase.rpc.assert_not_called()
    mock_emb.assert_not_called()

