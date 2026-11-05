import uuid
from api.v1.generate import GenerateInstrumentRequest
from services.prompt_service import prompt_service


def test_generate_instrument_request_archivos_ids():
    """Valida la serialización y deserialización de archivos_ids en GenerateInstrumentRequest."""
    file_id_1 = uuid.uuid4()
    file_id_2 = uuid.uuid4()
    req = GenerateInstrumentRequest(
        ref_evaluacion=uuid.uuid4(),
        tipo_instrumento="SOLUCIONARIO",
        prueba_json={"titulo_documento": "Certamen 1", "bloques": []},
        archivos_ids=[file_id_1, file_id_2],
    )
    assert req.archivos_ids == [file_id_1, file_id_2]

    # Sin archivos_ids (fallback por defecto a None)
    req_default = GenerateInstrumentRequest(
        ref_evaluacion=uuid.uuid4(),
        tipo_instrumento="SOLUCIONARIO",
        prueba_json={"titulo_documento": "Certamen 1", "bloques": []},
    )
    assert req_default.archivos_ids is None


def test_prompt_building_with_support_chunks():
    """Valida que los chunks de apoyo docente y la directiva vinculante se inyecten correctamente."""
    support_chunks = [
        {
            "nombre_archivo": "Clase_03_Arboles_Binarios.pdf",
            "chunk_idx": 4,
            "content": "Definición formal: Un Árbol Binario de Búsqueda (BST) satisface que para todo nodo u, val(v) < val(u) si v está en el subárbol izquierdo.",
        },
        {
            "nombre_archivo": "Apuntes_Catedra_Algoritmos.docx",
            "chunk_idx": 12,
            "content": "Teorema de altura esperada: En inserciones aleatorias, la altura esperada de un BST con n claves es O(log n).",
        },
    ]

    prueba_json = {
        "titulo_documento": "Evaluación de Estructuras de Datos",
        "bloques": [
            {
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "1",
                    "enunciado": "Explique la propiedad de orden en árboles BST y su altura promedio.",
                    "puntaje": 2.0,
                },
            }
        ],
    }

    system_prompt, user_prompt = prompt_service.build_instrument_prompt(
        tipo_instrumento="SOLUCIONARIO",
        prueba_json=prueba_json,
        instrucciones="Priorizar las demostraciones vistas en cátedra.",
        contexto_adicional={"asignatura": "Estructuras de Datos y Algoritmos"},
        support_chunks=support_chunks,
    )

    # Verificaciones sobre el prompt del usuario
    assert "--- MATERIAL Y CONTEXTO ACADÉMICO DEL DOCENTE (RAG) ---" in user_prompt
    assert "Clase_03_Arboles_Binarios.pdf" in user_prompt
    assert "Apuntes_Catedra_Algoritmos.docx" in user_prompt
    assert "Definición formal: Un Árbol Binario de Búsqueda" in user_prompt
    assert "--- FIN CONTEXTO ACADÉMICO ---" in user_prompt
    assert "DIRECTIVA VINCULANTE DE CÁTEDRA:" in user_prompt
    assert "Fundamenta las respuestas canónicas, justificaciones y métodos de resolución" in user_prompt


def test_prompt_building_without_support_chunks_fallback():
    """Valida que en ausencia de material de apoyo (fallback autónomo zero-shot) no se inyecte el bloque RAG."""
    prueba_json = {
        "titulo_documento": "Evaluación Rápida",
        "bloques": [
            {
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "1",
                    "enunciado": "¿Qué es la recursión?",
                    "puntaje": 1.0,
                },
            }
        ],
    }

    # Caso 1: support_chunks=None
    _, user_prompt_none = prompt_service.build_instrument_prompt(
        tipo_instrumento="SOLUCIONARIO",
        prueba_json=prueba_json,
        support_chunks=None,
    )
    assert "--- MATERIAL Y CONTEXTO ACADÉMICO DEL DOCENTE (RAG) ---" not in user_prompt_none
    assert "DIRECTIVA VINCULANTE DE CÁTEDRA:" not in user_prompt_none

    # Caso 2: support_chunks=[] (lista vacía)
    _, user_prompt_empty = prompt_service.build_instrument_prompt(
        tipo_instrumento="SOLUCIONARIO",
        prueba_json=prueba_json,
        support_chunks=[],
    )
    assert "--- MATERIAL Y CONTEXTO ACADÉMICO DEL DOCENTE (RAG) ---" not in user_prompt_empty
    assert "DIRECTIVA VINCULANTE DE CÁTEDRA:" not in user_prompt_empty
