from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from services.document_resolver import (
    document_resolver,
    extract_questions_from_blocks,
)


def test_extract_questions_from_blocks():
    bloques = [
        {
            "tipo": "ENCABEZADO_INSTITUCIONAL",
            "contenido": {"nombre_evaluacion": "Examen 1"}
        },
        {
            "tipo": "SECCION_TITULO",
            "contenido": {
                "numero_seccion": "I",
                "titulo": "Preguntas de Desarrollo"
            }
        },
        {
            "tipo": "ITEM_PREGUNTA",
            "contenido": {
                "numero": 1,
                "enunciado": "¿Cuál es la complejidad temporal de inserción en un árbol AVL?",
                "puntaje": "3.0 pts",
                "modalidad": "DESARROLLO",
                "sub_incisos": [
                    {"letra": "a", "enunciado": "Explique el peor caso", "puntaje": "1.5 pts"}
                ]
            }
        },
        {
            "tipo": "ITEM_PREGUNTA",
            "contenido": {
                "numero": 2,
                "enunciado": "¿Qué estructura de datos subyace en un Heap?",
                "puntaje": "2.0 pts",
                "modalidad": "SELECCION_MULTIPLE",
                "opciones_alternativas": [
                    {"letra": "A", "texto": "Arreglo"},
                    {"letra": "B", "texto": "Lista enlazada"}
                ]
            }
        }
    ]

    resumen = extract_questions_from_blocks(bloques)
    assert "[Sección I]: Preguntas de Desarrollo" in resumen
    assert "Pregunta 1 (3.0 pts)" in resumen
    assert "complejidad temporal de inserción en un árbol AVL" in resumen
    assert "Subinciso a (1.5 pts): Explique el peor caso" in resumen
    assert "Alternativa A) Arreglo" in resumen


@pytest.mark.asyncio
async def test_resolve_from_plantilla_json_direct():
    prueba_json = {
        "titulo_documento": "Control 2 de Redes",
        "bloques": [
            {
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": 1,
                    "enunciado": "Explique el protocolo TCP 3-way handshake.",
                    "puntaje": "2.5 pts"
                }
            }
        ]
    }

    result = await document_resolver.resolve_base_document(
        ref_evaluacion="eval-123",
        prueba_json=prueba_json,
        ref_archivo_base=None,
    )

    assert result["fuente"] == "PLANTILLA"
    assert result["nombre_documento"] == "Control 2 de Redes"
    assert "protocolo TCP 3-way handshake" in result["resumen_preguntas"]


@pytest.mark.asyncio
async def test_resolve_from_vector_store():
    # Mock supabase client where tabla_vector returns chunks
    mock_supabase = MagicMock()
    
    # Mock tabla_archivo query
    mock_archivo_query = MagicMock()
    mock_archivo_query.select.return_value = mock_archivo_query
    mock_archivo_query.eq.return_value = mock_archivo_query
    mock_archivo_data = {
        "id": "file-123",
        "nombre": "Prueba_Escrita_Subida.pdf",
        "storage_path": "evals/Prueba_Escrita_Subida.pdf",
        "tipo_mime": "application/pdf",
        "datos_plantilla": None,
    }
    mock_archivo_query.maybe_single.return_value.execute.return_value.data = mock_archivo_data
    mock_archivo_query.single.return_value.execute.return_value.data = mock_archivo_data

    # Mock tabla_vector query
    mock_vector_query = MagicMock()
    mock_vector_query.select.return_value = mock_vector_query
    mock_vector_query.eq.return_value = mock_vector_query
    mock_vector_query.execute.return_value.data = [
        {
            "content": "Pregunta 1: Describa las diferencias entre UDP y TCP.\nPregunta 2: Defina subnetting.",
            "metadata": {"chunk_index": 0}
        }
    ]

    def table_router(table_name):
        if table_name == "tabla_archivo":
            return mock_archivo_query
        elif table_name == "tabla_vector":
            return mock_vector_query
        return MagicMock()

    mock_supabase.table.side_effect = table_router

    with patch("services.document_resolver.get_supabase_client", return_value=mock_supabase):
        result = await document_resolver.resolve_base_document(
            ref_evaluacion="eval-123",
            prueba_json={},
            ref_archivo_base="file-123",
        )

        assert result["fuente"] == "VECTORES_CONTEXTO"
        assert result["nombre_documento"] == "Prueba_Escrita_Subida.pdf"
        assert "UDP y TCP" in result["resumen_preguntas"]


@pytest.mark.asyncio
async def test_resolve_from_storage_download_and_parser():
    # Mock supabase client where tabla_vector is empty, but storage has file bytes
    mock_supabase = MagicMock()

    mock_archivo_query = MagicMock()
    mock_archivo_query.select.return_value = mock_archivo_query
    mock_archivo_query.eq.return_value = mock_archivo_query
    mock_doc_data = {
        "id": "file-456",
        "nombre": "Documento_Subido.docx",
        "storage_path": "evals/Documento_Subido.docx",
        "tipo_mime": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "datos_plantilla": None,
    }
    mock_archivo_query.maybe_single.return_value.execute.return_value.data = mock_doc_data
    mock_archivo_query.single.return_value.execute.return_value.data = mock_doc_data

    mock_vector_query = MagicMock()
    mock_vector_query.select.return_value = mock_vector_query
    mock_vector_query.eq.return_value = mock_vector_query
    mock_vector_query.execute.return_value.data = []  # No vectors

    def table_router(table_name):
        if table_name == "tabla_archivo":
            return mock_archivo_query
        elif table_name == "tabla_vector":
            return mock_vector_query
        return MagicMock()

    mock_supabase.table.side_effect = table_router

    # Mock storage_service download_file
    fake_bytes = b"fake binary docx"

    # Mock parser
    mock_parser = MagicMock()
    mock_parser.parse = AsyncMock(return_value="Pregunta 1: Resuelva la ecuación diferencial dy/dx = y.")

    with patch("services.document_resolver.get_supabase_client", return_value=mock_supabase), \
         patch("services.document_resolver.storage_service.download_file", return_value=fake_bytes), \
         patch("services.parsers.factory.ParserFactory.get_parser", return_value=mock_parser):
        
        result = await document_resolver.resolve_base_document(
            ref_evaluacion="eval-123",
            prueba_json={},
            ref_archivo_base="file-456",
        )

        assert result["fuente"] == "PARSER_DIRECTO"
        assert result["nombre_documento"] == "Documento_Subido.docx"
        assert "ecuación diferencial" in result["resumen_preguntas"]
