import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from main import app
from services.generation_service import (
    _auto_fix_common_block_anomalies,
    _sanitize_raw_json,
)
from services.generation_tracker import GenerationTracker, generation_tracker

client = TestClient(app)


@pytest.fixture(autouse=True)
def mock_persistence_service():
    """
    Fixture que intercepta la persistencia real en Supabase (Storage y tabla_archivo)
    durante la ejecución de pruebas de integración en test_generation.
    Evita la creación y acumulación de documentos y archivos de prueba en la base de datos real.
    """
    with patch(
        "api.v1.generate.template_persistence_service.persist_generated_template"
    ) as mock_persist:
        def fake_persist(eval_id, doc, tipo_documento="DOCUMENTO", ref_gestor=None, nombre_docente=None):
            titulo = getattr(doc, "titulo_documento", "Documento") or "Documento"
            nombre = f"{titulo}.pdf" if not str(titulo).lower().endswith(".pdf") else str(titulo)
            return {
                "id": f"mock-test-archivo-{eval_id[:8]}",
                "nombre": nombre,
                "storage_path": f"evaluaciones/{eval_id}/mock_{nombre}",
                "tipo_documento": tipo_documento,
            }

        mock_persist.side_effect = fake_persist
        yield mock_persist


def test_sanitize_raw_json():
    # Caso 1: JSON limpio
    raw = '{"key": "value"}'
    assert _sanitize_raw_json(raw) == '{"key": "value"}'

    # Caso 2: Con bloques markdown ```json ... ```
    raw_md = '```json\n{"key": "value"}\n```'
    assert _sanitize_raw_json(raw_md) == '{"key": "value"}'

    # Caso 3: Con ``` sin etiqueta
    raw_md2 = '```\n{"key": "value"}\n```'
    assert _sanitize_raw_json(raw_md2) == '{"key": "value"}'


def test_auto_fix_common_block_anomalies():
    flawed_data = {
        "titulo_documento": "",
        "bloques": [
            {
                "tipo": "ENCABEZADO_INSTITUCIONAL",
                "contenido": {"asignatura": "IA"},
            },
            {
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "1",
                    "enunciado": "Explique RAG",
                    "puntaje": 2.0,
                    "opciones_alternativas": [{"letra": "A", "texto": "Opción 1"}],
                },
            },
        ],
    }

    fixed = _auto_fix_common_block_anomalies(flawed_data, "PRUEBA")
    assert fixed["version"] == 1
    assert fixed["tipo_plantilla"] == "PRUEBA"
    assert fixed["titulo_documento"] == "DOCUMENTO_PRUEBA"
    assert "id" in fixed["bloques"][0]
    assert fixed["bloques"][0]["id"].startswith("b_")
    assert "id" in fixed["bloques"][1]["contenido"]["opciones_alternativas"][0]


@pytest.mark.asyncio
async def test_generate_evaluation_endpoint():
    eval_id = "631a92d6-1a6b-43e3-87ec-f1e480e0be70"

    simulated_chunks = [
        {
            "id": "chk_1",
            "content": "Los árboles AVL son árboles binarios de búsqueda auto-balanceables.",
            "similarity": 0.89,
            "nombre_archivo": "cátedra.pdf",
            "chunk_idx": 4,
        }
    ]

    mock_llm_payload = {
        "version": 1,
        "tipo_plantilla": "PRUEBA",
        "titulo_documento": "CONTROL 1: ESTRUCTURAS DE DATOS",
        "configuracion_global": {
            "tamano_hoja": "LETTER",
            "margenes": "NORMAL",
            "tamano_fuente_base": 11,
            "mostrar_numeracion_pagina": True,
            "incluir_qr_evaluacion": False,
            "posicion_qr": "TOP_RIGHT",
        },
        "bloques": [
            {
                "id": "b_enc",
                "tipo": "ENCABEZADO_INSTITUCIONAL",
                "contenido": {
                    "institucion": "Universidad de Talca",
                    "facultad": "Facultad de Ingeniería",
                    "carrera": "Ingeniería Civil en Computación",
                    "asignatura": "Estructuras de Datos",
                    "codigo_asignatura": "CB-2024",
                    "docente": "Prof. Pérez",
                    "periodo": "2026",
                    "titulo_evaluacion": "CONTROL 1",
                    "fecha": "20/09/2026",
                    "puntaje_total": "6.0 puntos",
                    "exigencia": "60% para Nota 4.0",
                    "tiempo_estimado": "90 minutos",
                    "mostrar_logo": True,
                    "logo_url": "/img/logos/utalca-logo.png",
                    "alineacion_logo": "centro",
                },
            },
            {
                "id": "b_est",
                "tipo": "DATOS_ESTUDIANTE",
                "contenido": {
                    "mostrar_seccion": True,
                    "mostrar_nombre": True,
                    "mostrar_rut": True,
                    "mostrar_numero_copia": True,
                    "texto_nombre_placeholder": "NOMBRE (NO LLENAR):",
                    "etiqueta_seccion": "SECCION:",
                },
            },
            {
                "id": "b_inst",
                "tipo": "INSTRUCCIONES_GENERALES",
                "contenido": {
                    "items": ["Lea atentamente cada pregunta", "Dispone de 90 minutos"],
                    "mostrar_alerta_copia": True,
                    "texto_alerta_copia": "Integridad académica obligatoria.",
                },
            },
            {
                "id": "b_sec",
                "tipo": "SECCION_TITULO",
                "contenido": {
                    "numero_seccion": "1",
                    "titulo": "Preguntas Teóricas y Aplicadas",
                    "puntaje_seccion": "6.0 puntos",
                    "descripcion": "Desarrolle justificando sus respuestas.",
                },
            },
            {
                "id": "b_q1",
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "1",
                    "enunciado": "Explique el factor de balance en un árbol AVL y cuándo se requiere una rotación doble izquierda-derecha.",
                    "puntaje": 3.0,
                    "modalidad": "DESARROLLO",
                    "tipo_respuesta": "LINEAS_PUNTEADAS",
                    "cantidad_lineas": 6,
                    "opciones_alternativas": [],
                    "sub_incisos": [],
                },
            },
            {
                "id": "b_q2",
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "2",
                    "enunciado": "¿Cuál es la complejidad temporal en el peor caso para la inserción en un árbol AVL de n nodos?",
                    "puntaje": 3.0,
                    "modalidad": "SELECCION_MULTIPLE",
                    "tipo_respuesta": "LINEAS_PUNTEADAS",
                    "cantidad_lineas": 0,
                    "opciones_alternativas": [
                        {"id": "alt_1", "letra": "A", "texto": "O(1)", "es_correcta": False},
                        {"id": "alt_2", "letra": "B", "texto": "O(log n)", "es_correcta": True},
                        {"id": "alt_3", "letra": "C", "texto": "O(n)", "es_correcta": False},
                        {"id": "alt_4", "letra": "D", "texto": "O(n log n)", "es_correcta": False},
                    ],
                    "sub_incisos": [],
                },
            },
        ],
    }

    mock_chat_completion = MagicMock()
    mock_chat_completion.choices = [MagicMock()]
    mock_chat_completion.choices[0].message.content = json.dumps(mock_llm_payload)
    mock_chat_completion.usage.prompt_tokens = 850
    mock_chat_completion.usage.completion_tokens = 450
    mock_chat_completion.usage.total_tokens = 1300

    with patch("services.retrieval_service.retrieval_service.retrieve_context", new_callable=AsyncMock) as mock_ret:
        mock_ret.return_value = simulated_chunks
        with patch("services.generation_service.config_service.get_active_api_key", return_value="sk-or-dummy-key"):
            with patch("services.generation_service.AsyncOpenAI") as mock_openai_cls:
                mock_client_instance = AsyncMock()
                mock_client_instance.chat.completions.create.return_value = mock_chat_completion
                mock_openai_cls.return_value = mock_client_instance

                res = client.post(
                    "/api/v1/generate/evaluation",
                    json={
                        "ref_evaluacion": eval_id,
                        "instrucciones": "Crear certamen sobre árboles AVL con 2 preguntas",
                        "num_preguntas": 2,
                        "modalidad_preferida": "MIXTA",
                        "contexto_adicional": {
                            "asignatura": "Estructuras de Datos",
                            "docente": "Prof. Pérez",
                        },
                    },
                )

    assert res.status_code == 202
    res_data = res.json()
    assert res_data["success"] is True
    assert res_data["status"] == "INICIADO"
    job_id = res_data["job_id"]
    job = generation_tracker.get_job(job_id)
    assert job is not None
    assert job["status"] == "COMPLETADO"
    assert job["data"]["tipo_plantilla"] == "PRUEBA"
    assert len(job["data"]["bloques"]) == 6
    assert len(job["chunks_utilizados"]) == 1
    assert "traza" in job
    assert "1_solicitud_recibida" in job["traza"]["steps"]
    assert "6_validacion_pydantic" in job["traza"]["steps"]
    assert job["traza"]["steps"]["6_validacion_pydantic"]["is_valid"] is True


@pytest.mark.asyncio
async def test_generate_instrument_endpoint():
    eval_id = "631a92d6-1a6b-43e3-87ec-f1e480e0be70"

    test_input_json = {
        "version": 1,
        "tipo_plantilla": "PRUEBA",
        "titulo_documento": "Control Árboles",
        "bloques": [
            {
                "id": "b1",
                "tipo": "ITEM_PREGUNTA",
                "contenido": {"numero": "1", "enunciado": "Implementación de rotaciones AVL", "puntaje": 3.0},
            }
        ],
    }

    mock_rubric_payload = {
        "version": 1,
        "tipo_plantilla": "RUBRICA",
        "titulo_documento": "RÚBRICA: CONTROL ÁRBOLES",
        "configuracion_global": {
            "tamano_hoja": "LETTER",
            "margenes": "NORMAL",
            "tamano_fuente_base": 11,
            "mostrar_numeracion_pagina": True,
            "incluir_qr_evaluacion": False,
            "posicion_qr": "TOP_RIGHT",
        },
        "bloques": [
            {
                "id": "b_enc",
                "tipo": "ENCABEZADO_INSTITUCIONAL",
                "contenido": {
                    "institucion": "Universidad de Talca",
                    "asignatura": "Estructuras de Datos",
                    "docente": "Prof. Pérez",
                    "titulo_evaluacion": "RÚBRICA: CONTROL ÁRBOLES",
                    "puntaje_total": "100%",
                },
            },
            {
                "id": "b_rub",
                "tipo": "MATRIZ_RUBRICA",
                "contenido": {
                    "mostrar_peso": True,
                    "mostrar_resumen_calificacion": True,
                    "espacio_retroalimentacion": True,
                    "niveles": [
                        {"id": "lvl_pesimo", "titulo": "PÉSIMO", "rango_nota": "(1.0)", "puntos": 1},
                        {"id": "lvl_insatisfactorio", "titulo": "INSATISFACTORIO", "rango_nota": "(2.0 – 3.9)", "puntos": 2},
                        {"id": "lvl_regular", "titulo": "REGULAR", "rango_nota": "(4.0 – 4.9)", "puntos": 3},
                        {"id": "lvl_satisfactorio", "titulo": "SATISFACTORIO", "rango_nota": "(5.0 – 5.9)", "puntos": 4},
                        {"id": "lvl_excelente", "titulo": "EXCELENTE", "rango_nota": "(6.0 – 7.0)", "puntos": 5},
                    ],
                    "criterios": [
                        {
                            "id": "c1",
                            "nombre": "Corrección Algorítmica de Rotaciones",
                            "peso_porcentaje": 100.0,
                            "descriptores_por_nivel": {
                                "lvl_pesimo": "No implementa rotaciones o presenta errores conceptuales severos.",
                                "lvl_insatisfactorio": "Implementa solo una rotación simple con fallas en punteros.",
                                "lvl_regular": "Implementa rotaciones simples pero falla en balanceo doble.",
                                "lvl_satisfactorio": "Implementa rotaciones simples y dobles con pequeños desajustes.",
                                "lvl_excelente": "Implementa todas las rotaciones correctamente manteniendo invariante AVL.",
                            },
                        }
                    ],
                },
            },
        ],
    }

    mock_chat_completion = MagicMock()
    mock_chat_completion.choices = [MagicMock()]
    mock_chat_completion.choices[0].message.content = json.dumps(mock_rubric_payload)
    mock_chat_completion.usage.prompt_tokens = 900
    mock_chat_completion.usage.completion_tokens = 600
    mock_chat_completion.usage.total_tokens = 1500

    with patch("services.generation_service.config_service.get_active_api_key", return_value="sk-or-dummy-key"):
        with patch("services.generation_service.AsyncOpenAI") as mock_openai_cls:
            mock_client_instance = AsyncMock()
            mock_client_instance.chat.completions.create.return_value = mock_chat_completion
            mock_openai_cls.return_value = mock_client_instance

            res = client.post(
                "/api/v1/generate/instrument",
                json={
                    "ref_evaluacion": eval_id,
                    "tipo_instrumento": "RUBRICA",
                    "prueba_json": test_input_json,
                },
            )

    assert res.status_code == 202
    res_data = res.json()
    assert res_data["success"] is True
    assert res_data["status"] == "INICIADO"
    job_id = res_data["job_id"]
    job = generation_tracker.get_job(job_id)
    assert job is not None
    assert job["status"] == "COMPLETADO"
    assert job["data"]["tipo_plantilla"] == "RUBRICA"
    # Scaffold determinista: Encabezado institucional + Instrucciones generales + Matriz Rúbrica = 3 bloques
    assert len(job["data"]["bloques"]) == 3
    matriz = job["data"]["bloques"][2]["contenido"]
    assert len(matriz["niveles"]) == 5
    assert len(matriz["criterios"]) == 1
    assert matriz["criterios"][0]["peso_porcentaje"] == 100.0
    assert "traza" in job
    assert job["traza"]["steps"]["6_validacion_pydantic"]["is_valid"] is True


def test_auto_fix_root_level_block_recovery():
    raw_from_llm = {
        "ENCABEZADO_INSTITUCIONAL": {
            "asignatura": "Sistemas Operativos",
            "puntaje_total": 7.0,
        },
        "MATRIZ_RUBRICA": {
            "criterios": [
                {
                    "nombre": "Concurrencia",
                    "peso_porcentaje": 100.0,
                    "descriptores_por_nivel": {"lvl_excelente": "Perfecto"},
                }
            ]
        },
    }
    fixed = _auto_fix_common_block_anomalies(raw_from_llm, "RUBRICA")
    assert fixed["tipo_plantilla"] == "RUBRICA"
    assert len(fixed["bloques"]) == 2
    assert fixed["bloques"][0]["tipo"] == "ENCABEZADO_INSTITUCIONAL"
    assert fixed["bloques"][1]["tipo"] == "MATRIZ_RUBRICA"
    assert len(fixed["bloques"][1]["contenido"]["niveles"]) == 5  # Utalca canonical scale auto-fill
    assert fixed["bloques"][1]["contenido"]["niveles"][0]["titulo"] == "PÉSIMO"
    assert fixed["bloques"][1]["contenido"]["niveles"][4]["titulo"] == "EXCELENTE"


@pytest.mark.asyncio
async def test_generate_project_evaluation_endpoint():
    eval_id = "631a92d6-1a6b-43e3-87ec-f1e480e0be70"

    mock_project_payload = {
        "version": 1,
        "tipo_plantilla": "PRUEBA",
        "titulo_documento": "PROYECTO: SISTEMA RAG",
        "configuracion_global": {
            "tamano_hoja": "LETTER",
            "margenes": "NORMAL",
            "tamano_fuente_base": 11,
            "mostrar_numeracion_pagina": True,
            "incluir_qr_evaluacion": False,
            "posicion_qr": "TOP_RIGHT",
        },
        "bloques": [
            {
                "id": "b_enc",
                "tipo": "ENCABEZADO_INSTITUCIONAL",
                "contenido": {
                    "institucion": "Universidad de Talca",
                    "asignatura": "Inteligencia Artificial",
                    "docente": "Prof. Pérez",
                    "titulo_evaluacion": "PROYECTO FINAL",
                    "puntaje_total": "100 pts",
                },
            },
            {
                "id": "b_sec",
                "tipo": "SECCION_TITULO",
                "contenido": {
                    "numero_seccion": "1",
                    "titulo": "Fase 1: Ingesta y Embeddings",
                    "puntaje_seccion": "50 pts",
                },
            },
            {
                "id": "b_item",
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "1",
                    "enunciado": "Implementar pipeline de chunking semántico y pgvector",
                    "puntaje": 50.0,
                    "modalidad": "DESARROLLO",
                },
            },
        ],
    }

    mock_chat_completion = MagicMock()
    mock_chat_completion.choices = [MagicMock()]
    mock_chat_completion.choices[0].message.content = json.dumps(mock_project_payload)
    mock_chat_completion.usage.prompt_tokens = 500
    mock_chat_completion.usage.completion_tokens = 300
    mock_chat_completion.usage.total_tokens = 800

    with patch("services.retrieval_service.retrieval_service.retrieve_context", new_callable=AsyncMock) as mock_ret:
        mock_ret.return_value = []
        with patch("services.generation_service.config_service.get_active_api_key", return_value="sk-or-dummy-key"):
            with patch("services.generation_service.AsyncOpenAI") as mock_openai_cls:
                mock_client_instance = AsyncMock()
                mock_client_instance.chat.completions.create.return_value = mock_chat_completion
                mock_openai_cls.return_value = mock_client_instance

                res = client.post(
                    "/api/v1/generate/evaluation",
                    json={
                        "ref_evaluacion": eval_id,
                        "tipo_evaluacion": "PROYECTO",
                        "instrucciones": "Diseñar proyecto semestral de 2 fases sobre arquitectura RAG",
                    },
                )

    assert res.status_code == 202
    res_data = res.json()
    assert res_data["success"] is True
    assert res_data["status"] == "INICIADO"
    job_id = res_data["job_id"]
    job = generation_tracker.get_job(job_id)
    assert job is not None
    assert job["status"] == "COMPLETADO"
    assert job["data"]["titulo_documento"] == "PROYECTO: SISTEMA RAG"
    # Scaffold determinista: Encabezado + DatosEstudiante + Instrucciones + Seccion + Item = 5 bloques
    assert len(job["data"]["bloques"]) == 5
    assert "1_solicitud_recibida" in job["traza"]["steps"]
    assert job["traza"]["steps"]["1_solicitud_recibida"]["tipo_evaluacion"] == "PROYECTO"


@pytest.mark.asyncio
async def test_generate_pauta_cotejo_endpoint():
    eval_id = "631a92d6-1a6b-43e3-87ec-f1e480e0be70"

    test_input_json = {
        "version": 1,
        "tipo_plantilla": "PRUEBA",
        "titulo_documento": "Laboratorio Redes",
        "bloques": [
            {
                "id": "b1",
                "tipo": "ITEM_PREGUNTA",
                "contenido": {"numero": "1", "enunciado": "Configuración de router y máscara /24", "puntaje": 2.0},
            }
        ],
    }

    mock_cotejo_payload = {
        "version": 1,
        "tipo_plantilla": "PAUTA_COTEJO",
        "titulo_documento": "PAUTA DE COTEJO - LAB REDES",
        "bloques": [
            {
                "id": "b_cot",
                "tipo": "TABLA_LISTA_COTEJO",
                "contenido": {
                    "mostrar_puntajes": True,
                    "mostrar_observaciones": True,
                    "mostrar_firma_evaluador": True,
                    "items": [
                        {
                            "id": "it_1",
                            "numero": 1,
                            "indicador": "Configura correctamente la IP estática y máscara.",
                            "puntaje_maximo": 2.0,
                            "observaciones_default": "",
                        },
                        {
                            "id": "it_2",
                            "numero": 2,
                            "indicador": "Verifica conectividad ICMP con el servidor.",
                            "puntaje_maximo": 2.0,
                            "observaciones_default": "",
                        },
                    ],
                },
            }
        ],
    }

    mock_chat_completion = MagicMock()
    mock_chat_completion.choices = [MagicMock()]
    mock_chat_completion.choices[0].message.content = json.dumps(mock_cotejo_payload)
    mock_chat_completion.usage.prompt_tokens = 600
    mock_chat_completion.usage.completion_tokens = 400
    mock_chat_completion.usage.total_tokens = 1000

    with patch("services.generation_service.config_service.get_active_api_key", return_value="sk-or-dummy-key"):
        with patch("services.generation_service.AsyncOpenAI") as mock_openai_cls:
            mock_client_instance = AsyncMock()
            mock_client_instance.chat.completions.create.return_value = mock_chat_completion
            mock_openai_cls.return_value = mock_client_instance

            res = client.post(
                "/api/v1/generate/instrument",
                json={
                    "ref_evaluacion": eval_id,
                    "tipo_instrumento": "PAUTA_COTEJO",
                    "prueba_json": test_input_json,
                    "contexto_adicional": {
                        "curso_nombre": "Redes de Computadores",
                        "curso_codigo": "ICC-204",
                    },
                },
            )

    assert res.status_code == 202
    res_data = res.json()
    assert res_data["success"] is True
    assert res_data["status"] == "INICIADO"
    job_id = res_data["job_id"]
    job = generation_tracker.get_job(job_id)
    assert job is not None
    assert job["status"] == "COMPLETADO"
    assert job["data"]["tipo_plantilla"] == "PAUTA_COTEJO"
    # Scaffold determinista: Encabezado + DatosEstudiante + Instrucciones + TablaListaCotejo = 4 bloques
    assert len(job["data"]["bloques"]) == 4
    tipos = [b["tipo"] for b in job["data"]["bloques"]]
    assert "ENCABEZADO_INSTITUCIONAL" in tipos
    assert "DATOS_ESTUDIANTE" in tipos
    assert "INSTRUCCIONES_GENERALES" in tipos
    assert "TABLA_LISTA_COTEJO" in tipos
    cotejo = next(b for b in job["data"]["bloques"] if b["tipo"] == "TABLA_LISTA_COTEJO")
    assert len(cotejo["contenido"]["items"]) == 2
    assert cotejo["contenido"]["items"][0]["indicador"] == "Configura correctamente la IP estática y máscara."


@pytest.mark.asyncio
async def test_generate_evaluation_with_pure_blocks_response_and_metadata():
    """
    Verifica que cuando el LLM responde ÚNICAMENTE con el contenedor {'bloques': [...]},
    el sistema ensambla deterministamente el DocumentoPlantillaJSON completo inyectando:
    1. configuracion_global estándar oficial.
    2. Encabezado institucional con nombre real de curso, docente real, periodo y facultades limpias.
    3. Bloques pedagógicos del LLM.
    """
    eval_id = "631a92d6-1a6b-43e3-87ec-f1e480e0be70"

    mock_llm_pure_blocks = {
        "bloques": [
            {
                "id": "b_sec_dist",
                "tipo": "SECCION_TITULO",
                "contenido": {
                    "numero_seccion": "1",
                    "titulo": "Consenso Distribuido y Algoritmos Paxos / Raft",
                    "puntaje_seccion": "10.0 puntos",
                },
            },
            {
                "id": "b_preg_raft",
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "1",
                    "enunciado": "Explique el mecanismo de elección de líder en el protocolo Raft ante un timeout de heartbeat.",
                    "puntaje": 10.0,
                    "modalidad": "DESARROLLO",
                    "tipo_respuesta": "CUADRO_TEXTO",
                    "cantidad_lineas": 8,
                },
            },
        ]
    }

    mock_chat_completion = MagicMock()
    mock_chat_completion.choices = [MagicMock()]
    mock_chat_completion.choices[0].message.content = json.dumps(mock_llm_pure_blocks)
    mock_chat_completion.usage.prompt_tokens = 400
    mock_chat_completion.usage.completion_tokens = 250
    mock_chat_completion.usage.total_tokens = 650

    with patch("services.retrieval_service.retrieval_service.retrieve_context", new_callable=AsyncMock) as mock_ret:
        mock_ret.return_value = []
        with patch("services.generation_service.config_service.get_active_api_key", return_value="sk-or-dummy-key"):
            with patch("services.generation_service.AsyncOpenAI") as mock_openai_cls:
                mock_client_instance = AsyncMock()
                mock_client_instance.chat.completions.create.return_value = mock_chat_completion
                mock_openai_cls.return_value = mock_client_instance

                res = client.post(
                    "/api/v1/generate/evaluation",
                    json={
                        "ref_evaluacion": eval_id,
                        "tipo_evaluacion": "PRUEBA",
                        "instrucciones": "Pregunta de consenso distribuido",
                        "nombre_docente": "Dr. Nicolás Cuadra",
                        "contexto_adicional": {
                            "nombre_curso": "Sistemas Distribuidos",
                            "codigo_curso": "ICC-501",
                            "periodo": "2026-1",
                            "titulo_evaluacion": "CONTROL 1: CONSENSO",
                        },
                    },
                )

    assert res.status_code == 202
    res_data = res.json()
    assert res_data["success"] is True
    assert res_data["status"] == "INICIADO"
    job_id = res_data["job_id"]
    job = generation_tracker.get_job(job_id)
    assert job is not None
    assert job["status"] == "COMPLETADO"

    # 1. Configuración global ensamblada automáticamente por el sistema
    doc = job["data"]
    assert doc["version"] == 1
    assert doc["tipo_plantilla"] == "PRUEBA"
    assert doc["titulo_documento"] == "Nueva Prueba"
    assert doc["configuracion_global"]["tamano_hoja"] == "LETTER"
    assert doc["configuracion_global"]["margenes"] == "NORMAL"

    # 2. Encabezado institucional determinista con metadata real
    encabezado = doc["bloques"][0]
    assert encabezado["tipo"] == "ENCABEZADO_INSTITUCIONAL"
    enc_content = encabezado["contenido"]
    assert enc_content["asignatura"] == "Sistemas Distribuidos"
    assert enc_content["docente"] == "Dr. Nicolás Cuadra"
    assert enc_content["periodo"] == "2026-1"
    assert "2026-1" in enc_content["codigo_asignatura"]
    assert enc_content["titulo_evaluacion"] == "CONTROL 1: CONSENSO"
    assert enc_content["facultad"] == ""
    assert enc_content["carrera"] == ""

    # 3. Bloques pedagógicos del LLM incorporados íntegramente
    tipos = [b["tipo"] for b in doc["bloques"]]
    assert "SECCION_TITULO" in tipos
    assert "ITEM_PREGUNTA" in tipos
    pregunta = next(b for b in doc["bloques"] if b["tipo"] == "ITEM_PREGUNTA")
    assert "Raft" in pregunta["contenido"]["enunciado"]


@pytest.mark.asyncio
async def test_generate_evaluation_with_custom_titulo_documento():
    """Verifica que si el cliente envía un titulo_documento coordinado (ej: 'Nueva Prueba (2)'), se respeta fielmente."""
    eval_id = "631a92d6-1a6b-43e3-87ec-f1e480e0be70"

    mock_llm_pure_blocks = {
        "bloques": [
            {
                "id": "b_preg_1",
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "1",
                    "enunciado": "Defina tolerancia a fallos bizantinos.",
                    "puntaje": 5.0,
                    "modalidad": "DESARROLLO",
                },
            },
        ]
    }

    mock_chat_completion = MagicMock()
    mock_chat_completion.choices = [MagicMock()]
    mock_chat_completion.choices[0].message.content = json.dumps(mock_llm_pure_blocks)
    mock_chat_completion.usage.prompt_tokens = 300
    mock_chat_completion.usage.completion_tokens = 150
    mock_chat_completion.usage.total_tokens = 450

    with patch("services.retrieval_service.retrieval_service.retrieve_context", new_callable=AsyncMock) as mock_ret:
        mock_ret.return_value = []
        with patch("services.generation_service.config_service.get_active_api_key", return_value="sk-or-dummy-key"):
            with patch("services.generation_service.AsyncOpenAI") as mock_openai_cls:
                mock_client_instance = AsyncMock()
                mock_client_instance.chat.completions.create.return_value = mock_chat_completion
                mock_openai_cls.return_value = mock_client_instance

                res = client.post(
                    "/api/v1/generate/evaluation",
                    json={
                        "ref_evaluacion": eval_id,
                        "tipo_evaluacion": "PRUEBA",
                        "instrucciones": "Tolerancia a fallos",
                        "titulo_documento": "Nueva Prueba (2)",
                        "contexto_adicional": {
                            "titulo_evaluacion": "Prueba 1",
                        },
                    },
                )

    assert res.status_code == 202
    res_data = res.json()
    assert res_data["success"] is True
    assert res_data["status"] == "INICIADO"
    job_id = res_data["job_id"]
    job = generation_tracker.get_job(job_id)
    assert job is not None
    assert job["status"] == "COMPLETADO"
    doc = job["data"]
    assert doc["titulo_documento"] == "Nueva Prueba (2)"
    encabezado = doc["bloques"][0]
    assert encabezado["contenido"]["titulo_evaluacion"] == "PRUEBA 1"


def test_generation_tracker_pubsub():
    tracker = GenerationTracker()
    job_id = "test_pubsub_job"
    tracker.register_job(job_id, "eval_uuid_1", "EVALUACION")
    queue = tracker.subscribe(job_id)

    # 1. Evento connected
    item1 = queue.get_nowait()
    assert item1 == ("connected", {"job_id": job_id, "status": "CONECTADO"})

    # 2. Evento step (con total_pasos=5 por defecto)
    tracker.emit_step(job_id, 1, 5, "Recuperando bibliografía y contexto con RAG...", 15)
    item2 = queue.get_nowait()
    assert item2[0] == "step"
    assert item2[1]["pasoActual"] == 1
    assert item2[1]["totalPasos"] == 5
    assert item2[1]["porcentaje"] == 15

    # 3. Evento pulse
    tracker.emit_pulse(job_id, "IA redactando preguntas y consignas de evaluación...", 56, 8)
    item_pulse = queue.get_nowait()
    assert item_pulse[0] == "pulse"
    assert item_pulse[1]["job_id"] == job_id
    assert item_pulse[1]["descripcion"] == "IA redactando preguntas y consignas de evaluación..."
    assert item_pulse[1]["porcentaje"] == 56
    assert item_pulse[1]["tiempo_transcurrido"] == 8

    # Verificar actualización en el job
    job = tracker.get_job(job_id)
    assert job is not None
    assert job["porcentaje"] == 56
    assert job["descripcion"] == "IA redactando preguntas y consignas de evaluación..."

    # 4. Evento completed
    tracker.complete_job(job_id, "file_xyz", "examen.pdf", {"modelo_utilizado": "mock-model"})
    item3 = queue.get_nowait()
    assert item3[0] == "completed"
    assert item3[1]["archivo_id"] == "file_xyz"
    assert item3[1]["status"] == "COMPLETADO"

    # 5. Marcador de fin de stream (None)
    item4 = queue.get_nowait()
    assert item4 is None

    tracker.unsubscribe(job_id, queue)
    assert job_id not in tracker._listeners


def test_generation_sse_endpoint():
    job_id = "test_sse_endpoint_job"
    generation_tracker.register_job(job_id, "eval_sse_1", "EVALUACION")
    generation_tracker.emit_step(job_id, 1, 4, "RAG Context", 25)
    generation_tracker.complete_job(job_id, "file_sse_99", "evaluacion_final.pdf")

    res = client.get(f"/api/v1/generate/events/{job_id}")
    assert res.status_code == 200
    assert "text/event-stream" in res.headers["content-type"]
    body = res.text
    assert "event: completed" in body
    assert "file_sse_99" in body
    assert "COMPLETADO" in body


def test_generation_status_endpoint():
    job_id = "test_status_endpoint_job"
    generation_tracker.register_job(job_id, "eval_stat_1", "INSTRUMENTO")
    res = client.get(f"/api/v1/generate/status/{job_id}")
    assert res.status_code == 200
    assert res.json()["job_id"] == job_id
    assert res.json()["status"] == "GENERANDO"


@pytest.mark.parametrize(
    ("niveles_custom", "pesos_iniciales"),
    [
        (
            [
                {"id": "lvl_inicial", "titulo": "Inicial", "rango_nota": "(1.0 - 2.9)", "puntos": 1},
                {"id": "lvl_intermedio", "titulo": "Intermedio", "rango_nota": "(3.0 - 4.9)", "puntos": 3},
                {"id": "lvl_avanzado", "titulo": "Avanzado", "rango_nota": "(5.0 - 7.0)", "puntos": 5},
            ],
            [33.0, 33.0, 33.0],
        ),
        (
            [
                {"id": "lvl_col_1", "titulo": "Nulo", "rango_nota": "(1.0)", "puntos": 0},
                {"id": "lvl_col_2", "titulo": "Deficiente", "rango_nota": "(2.0)", "puntos": 1},
                {"id": "lvl_col_3", "titulo": "Básico", "rango_nota": "(3.0)", "puntos": 2},
                {"id": "lvl_col_4", "titulo": "Adecuado", "rango_nota": "(4.5)", "puntos": 3},
                {"id": "lvl_col_5", "titulo": "Destacado", "rango_nota": "(6.0)", "puntos": 4},
                {"id": "lvl_col_6", "titulo": "Sobresaliente", "rango_nota": "(7.0)", "puntos": 5},
            ],
            [10.0, 20.0, 30.0],
        ),
    ],
)
def test_auto_fix_rubric_preserves_dynamic_levels_and_normalizes_weights(niveles_custom, pesos_iniciales):
    """BUG-03: Rúbricas de 3 y 6 columnas conservan sus IDs dinámicos y normalizan peso_porcentaje a 100 exacto."""
    expected_ids = [lvl["id"] for lvl in niveles_custom]
    criterios = [
        {
            "id": f"crit_{idx}",
            "nombre": f"Criterio {idx + 1}",
            "peso_porcentaje": peso,
            "descriptores_por_nivel": {lvl_id: f"Descriptor {lvl_id}" for lvl_id in expected_ids},
        }
        for idx, peso in enumerate(pesos_iniciales)
    ]

    raw_rubric = {
        "tipo_plantilla": "RUBRICA",
        "bloques": [
            {
                "id": "b_rub_dyn",
                "tipo": "MATRIZ_RUBRICA",
                "contenido": {
                    "niveles": niveles_custom,
                    "criterios": criterios,
                },
            }
        ],
    }

    fixed = _auto_fix_common_block_anomalies(raw_rubric, "RUBRICA")
    matriz = fixed["bloques"][0]["contenido"]

    assert [lvl["id"] for lvl in matriz["niveles"]] == expected_ids
    for crit in matriz["criterios"]:
        assert list(crit["descriptores_por_nivel"].keys()) == expected_ids
        assert "lvl_pesimo" not in crit["descriptores_por_nivel"]
        assert "lvl_excelente" not in crit["descriptores_por_nivel"]

    total_peso = round(sum(c["peso_porcentaje"] for c in matriz["criterios"]), 1)
    assert total_peso == 100.0


def test_template_persistence_builds_url_destino_with_curso_id():
    """BUG-01: TemplatePersistenceService construye url_destino con curso_id, eval_id, tipo_plantilla y archivoId."""
    from schemas.template_schemas import DocumentoPlantillaJSON
    from services.template_persistence_service import TemplatePersistenceService

    eval_id = "eval-uuid-1234"
    curso_id = "curso-uuid-5678"
    gestor_id = "docente-uuid-9999"
    archivo_id = "archivo-uuid-0001"

    doc = DocumentoPlantillaJSON(
        version=1,
        tipo_plantilla="RUBRICA",
        titulo_documento="Rúbrica Certamen 1",
        bloques=[],
    )

    mock_supabase = MagicMock()

    eval_table = MagicMock()
    eval_table.select.return_value.eq.return_value.maybe_single.return_value.execute.return_value = MagicMock(
        data={"ref_gestor": gestor_id, "ref_curso": curso_id}
    )

    archivo_table = MagicMock()
    archivo_table.insert.return_value.execute.return_value = MagicMock(
        data=[
            {
                "id": archivo_id,
                "nombre": "Rúbrica Certamen 1.pdf",
                "storage_path": f"evaluaciones/{eval_id}/mock.pdf",
                "tipo_documento": "INSTRUMENTO",
            }
        ]
    )

    notif_table = MagicMock()
    notif_table.insert.return_value.execute.return_value = MagicMock(data=[{"id": "notif-1"}])

    def table_router(name):
        if name == "tabla_evaluacion":
            return eval_table
        if name == "tabla_archivo":
            return archivo_table
        if name == "tabla_notificacion":
            return notif_table
        raise AssertionError(f"Tabla inesperada: {name}")

    mock_supabase.table.side_effect = table_router

    with patch("services.template_persistence_service.get_supabase_client", return_value=mock_supabase):
        service = TemplatePersistenceService()
        result = service.persist_generated_template(
            eval_id=eval_id,
            doc=doc,
            tipo_documento="INSTRUMENTO",
        )

    assert result["id"] == archivo_id
    notif_table.insert.assert_called_once()
    notif_payload = notif_table.insert.call_args[0][0]
    assert notif_payload["ref_curso"] == curso_id
    assert (
        notif_payload["url_destino"]
        == f"/docente/curso/{curso_id}/evaluacion/{eval_id}/plantilla?tipo=RUBRICA&archivoId={archivo_id}"
    )
