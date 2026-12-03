from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from services.retrieval_service import RetrievalService
from services.trace_service import GenerationTracer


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

