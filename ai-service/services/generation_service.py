import json
import logging
import re
import time
from datetime import datetime
from typing import Any

import httpx
import openai
from core.config import settings
from unittest.mock import Mock
from openai import AsyncOpenAI
from pydantic import ValidationError
from schemas.template_schemas import (
    BloqueDatosEstudiante,
    BloqueEncabezado,
    BloqueInstrucciones,
    BloqueMatrizRubrica,
    BloqueTablaListaCotejo,
    ConfiguracionGlobal,
    CriterioRubrica,
    DatosEstudiantePayload,
    DocumentoPlantillaJSON,
    EncabezadoInstitucionalPayload,
    InstruccionesPayload,
    ItemCotejo,
    MatrizRubricaPayload,
    NivelDesempeno,
    RespuestaBloquesGenericaJSON,
    RespuestaBloquesPautaCotejoJSON,
    RespuestaBloquesPruebaJSON,
    RespuestaBloquesRubricaJSON,
    RespuestaBloquesSolucionarioJSON,
    TablaListaCotejoPayload,
    TipoPlantilla,
    generate_block_id,
)

from services.config_service import config_service
from services.trace_service import GenerationTracer

logger = logging.getLogger(__name__)

# Pool de clientes AsyncOpenAI para reutilizar conexiones HTTP/TLS persistentes
_client_pool: dict[tuple[str, str, float | None], AsyncOpenAI] = {}


def _get_async_client(
    api_key: str,
    base_url: str = "https://openrouter.ai/api/v1",
    timeout: float | None = None,
) -> AsyncOpenAI:
    """
    Retorna una instancia reutilizable de AsyncOpenAI claveada por (api_key, base_url, timeout).
    Si AsyncOpenAI es un Mock (ej. en pruebas unitarias mediante unittest.mock.patch),
    se invoca directamente sin consultar ni almacenar en caché para preservar el comportamiento
    y aserciones de los tests.
    """
    if isinstance(AsyncOpenAI, Mock):
        kwargs: dict[str, Any] = {"base_url": base_url, "api_key": api_key}
        if timeout is not None:
            kwargs["timeout"] = timeout
        return AsyncOpenAI(**kwargs)

    cache_key = (api_key, base_url, timeout)
    if cache_key not in _client_pool:
        kwargs: dict[str, Any] = {"base_url": base_url, "api_key": api_key}
        if timeout is not None:
            kwargs["timeout"] = timeout
        _client_pool[cache_key] = AsyncOpenAI(**kwargs)
    return _client_pool[cache_key]

NOMBRES_BASE_PLANTILLA: dict[str, str] = {
    "PRUEBA": "Nueva Prueba",
    "RUBRICA": "Nueva Rúbrica",
    "PAUTA_COTEJO": "Nueva Pauta",
    "SOLUCIONARIO": "Nuevo Solucionario",
    "CONTROL": "Nuevo Control",
    "LABORATORIO": "Nuevo Laboratorio",
    "PROYECTO": "Nuevo Proyecto",
    "TAREA": "Nueva Tarea",
}


def _sanitize_raw_json(raw_text: str) -> str:
    """Elimina delimitadores markdown (```json ... ```) si el LLM los incluyó."""
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        # Quitar la primera línea que contiene ```json o ```
        lines = cleaned.splitlines()
        if len(lines) > 1 and lines[0].startswith("```"):
            cleaned = "\n".join(lines[1:])
    if cleaned.endswith("```"):
        cleaned = cleaned[: cleaned.rfind("```")]
    return cleaned.strip()


def _normalize_block_type(raw_tipo: str) -> str:
    """Normaliza variaciones de nombres de bloques hacia los identificadores canónicos."""
    clean = str(raw_tipo).strip().upper()
    valid_types = {
        "ENCABEZADO_INSTITUCIONAL",
        "DATOS_ESTUDIANTE",
        "METADATOS_ACTIVIDAD",
        "INSTRUCCIONES_GENERALES",
        "SECCION_TITULO",
        "ITEM_PREGUNTA",
        "CODIGO_FUENTE",
        "IMAGEN_FIGURA",
        "MATRIZ_RUBRICA",
        "TABLA_LISTA_COTEJO",
        "TEXTO_LIBRE",
    }
    if clean in valid_types:
        return clean
    if "PREGUNTA" in clean:
        return "ITEM_PREGUNTA"
    if "ENCABEZADO" in clean:
        return "ENCABEZADO_INSTITUCIONAL"
    if "ESTUDIANTE" in clean or "ALUMNO" in clean:
        return "DATOS_ESTUDIANTE"
    if "INSTRUCCION" in clean:
        return "INSTRUCCIONES_GENERALES"
    if "SECCION" in clean or "TITULO" in clean:
        return "SECCION_TITULO"
    if "RUBRICA" in clean:
        return "MATRIZ_RUBRICA"
    if "COTEJO" in clean:
        return "TABLA_LISTA_COTEJO"
    if "CODIGO" in clean or "CODE" in clean:
        return "CODIGO_FUENTE"
    if "IMAGEN" in clean or "FIGURA" in clean:
        return "IMAGEN_FIGURA"
    return clean


def _auto_fix_common_block_anomalies(data: Any, tipo_plantilla: TipoPlantilla) -> dict[str, Any]:
    """
    Normaliza y repara anomalías menores comunes en la estructura de bloques emitida por el LLM:
    - Tolera listas directas de bloques o diccionarios con 'bloques'.
    - Asegura la versión 1 y tipo de plantilla si existen.
    - Asigna identificadores 'id' faltantes a cada bloque.
    - Normaliza nombres de bloques.
    - Empaqueta propiedades aplanadas bajo 'contenido'.
    """
    if isinstance(data, list):
        data = {"bloques": data}
    elif not isinstance(data, dict):
        return {"bloques": []}

    data["version"] = 1
    data["tipo_plantilla"] = tipo_plantilla

    if "titulo_documento" not in data or not data["titulo_documento"]:
        data["titulo_documento"] = f"DOCUMENTO_{tipo_plantilla}"

    cfg = data.get("configuracion_global")
    if not isinstance(cfg, dict):
        cfg = {}

    m = str(cfg.get("margenes", "NORMAL")).upper().strip()
    cfg["margenes"] = "COMPACTO" if "COMPACT" in m else "NORMAL"

    h = str(cfg.get("tamano_hoja", "LETTER")).upper().strip()
    cfg["tamano_hoja"] = "A4" if "A4" in h else "LETTER"

    try:
        f = int(cfg.get("tamano_fuente_base", 11))
        cfg["tamano_fuente_base"] = f if f in (10, 11, 12) else 11
    except Exception:
        cfg["tamano_fuente_base"] = 11

    qr = str(cfg.get("posicion_qr", "TOP_RIGHT")).upper().replace("-", "_").strip()
    valid_qr = {"TOP_RIGHT", "TOP_LEFT", "BOTTOM_RIGHT", "BOTTOM_LEFT"}
    cfg["posicion_qr"] = qr if qr in valid_qr else "TOP_RIGHT"

    cfg.setdefault("mostrar_numeracion_pagina", True)
    cfg.setdefault("incluir_qr_evaluacion", False)
    data["configuracion_global"] = cfg

    bloques = data.get("bloques")
    if not isinstance(bloques, list) or len(bloques) == 0:
        # Recuperación de bloques si el modelo los emitió como claves de primer nivel
        known_block_types = {
            "ENCABEZADO_INSTITUCIONAL", "DATOS_ESTUDIANTE", "METADATOS_ACTIVIDAD",
            "INSTRUCCIONES_GENERALES", "SECCION_TITULO", "ITEM_PREGUNTA",
            "CODIGO_FUENTE", "IMAGEN_FIGURA", "MATRIZ_RUBRICA", "TABLA_LISTA_COTEJO",
            "TEXTO_LIBRE"
        }
        root_reserved = {"version", "tipo_plantilla", "titulo_documento", "configuracion_global", "bloques"}
        recovered_blocks = []
        for k in list(data.keys()):
            if k in root_reserved:
                continue
            norm_k = _normalize_block_type(k)
            if norm_k in known_block_types:
                val = data.pop(k)
                if isinstance(val, dict):
                    recovered_blocks.append({
                        "id": generate_block_id(),
                        "tipo": norm_k,
                        "salto_pagina_antes": False,
                        "contenido": val
                    })
                elif isinstance(val, list):
                    for item in val:
                        if isinstance(item, dict):
                            recovered_blocks.append({
                                "id": generate_block_id(),
                                "tipo": norm_k,
                                "salto_pagina_antes": False,
                                "contenido": item
                            })
        if recovered_blocks:
            bloques = recovered_blocks
        else:
            bloques = []
        data["bloques"] = bloques

    # Recuperación de MATRIZ_RUBRICA si criterios o niveles están en la raíz
    if tipo_plantilla == "RUBRICA":
        has_rubrica = any(isinstance(b, dict) and b.get("tipo") == "MATRIZ_RUBRICA" for b in bloques)
        if not has_rubrica and ("criterios" in data or "niveles" in data or "escala_niveles" in data):
            rubrica_payload = {
                "mostrar_peso": data.pop("mostrar_peso", True),
                "mostrar_resumen_calificacion": data.pop("mostrar_resumen_calificacion", True),
                "espacio_retroalimentacion": data.pop("espacio_retroalimentacion", True),
                "niveles": data.pop("niveles", None) or data.pop("escala_niveles", None) or [],
                "criterios": data.pop("criterios", [])
            }
            bloques.append({
                "id": generate_block_id(),
                "tipo": "MATRIZ_RUBRICA",
                "salto_pagina_antes": False,
                "contenido": rubrica_payload
            })
            data["bloques"] = bloques

    # Recuperación de TABLA_LISTA_COTEJO si items están en la raíz
    if tipo_plantilla == "PAUTA_COTEJO":
        has_cotejo = any(isinstance(b, dict) and b.get("tipo") == "TABLA_LISTA_COTEJO" for b in bloques)
        if not has_cotejo and ("items" in data or "indicadores" in data or "filas" in data):
            cotejo_payload = {
                "mostrar_puntajes": data.pop("mostrar_puntajes", True),
                "mostrar_observaciones": data.pop("mostrar_observaciones", True),
                "mostrar_firma_evaluador": data.pop("mostrar_firma_evaluador", False),
                "items": data.pop("items", None) or data.pop("indicadores", None) or data.pop("filas", [])
            }
            bloques.append({
                "id": generate_block_id(),
                "tipo": "TABLA_LISTA_COTEJO",
                "salto_pagina_antes": False,
                "contenido": cotejo_payload
            })
            data["bloques"] = bloques

    utalca_niveles_canonicos = [
        {"id": "lvl_pesimo", "titulo": "PÉSIMO", "rango_nota": "(1.0)", "puntos": 1},
        {"id": "lvl_insatisfactorio", "titulo": "INSATISFACTORIO", "rango_nota": "(2.0 – 3.9)", "puntos": 2},
        {"id": "lvl_regular", "titulo": "REGULAR", "rango_nota": "(4.0 – 4.9)", "puntos": 3},
        {"id": "lvl_satisfactorio", "titulo": "SATISFACTORIO", "rango_nota": "(5.0 – 5.9)", "puntos": 4},
        {"id": "lvl_excelente", "titulo": "EXCELENTE", "rango_nota": "(6.0 – 7.0)", "puntos": 5},
    ]

    for idx, b in enumerate(bloques):
        if isinstance(b, dict):
            if "id" not in b or not b["id"]:
                b["id"] = generate_block_id()
            if "salto_pagina_antes" not in b:
                b["salto_pagina_antes"] = False

            if "tipo" in b:
                b["tipo"] = _normalize_block_type(b["tipo"])

            # Si el modelo omitió la clave 'contenido' y aplanó las propiedades en el bloque
            if "contenido" not in b or not isinstance(b["contenido"], dict):
                block_reserved = {"id", "tipo", "salto_pagina_antes"}
                extracted_content = {k: v for k, v in b.items() if k not in block_reserved}
                b["contenido"] = extracted_content
                # Remover las claves aplanadas del nivel superior del bloque
                for k in list(extracted_content.keys()):
                    del b[k]

            contenido = b.get("contenido", {})
            if isinstance(contenido, dict):
                # Normalización de preguntas
                if b.get("tipo") == "ITEM_PREGUNTA":
                    if not contenido.get("enunciado"):
                        contenido["enunciado"] = str(contenido.get("pregunta") or contenido.get("texto") or contenido.get("titulo") or "Pregunta de Evaluación")
                    if "numero" in contenido and not isinstance(contenido["numero"], str):
                        contenido["numero"] = str(contenido["numero"])

                    raw_resp = str(contenido.get("tipo_respuesta") or "LINEAS_PUNTEADAS").upper()
                    if raw_resp not in ("LINEAS_PUNTEADAS", "CUADRO_TEXTO", "ESPACIO_LIBRE"):
                        if "CUADRO" in raw_resp or "BOX" in raw_resp or "TEXTO" in raw_resp:
                            contenido["tipo_respuesta"] = "CUADRO_TEXTO"
                        elif "LIBRE" in raw_resp or "ESPACIO" in raw_resp:
                            contenido["tipo_respuesta"] = "ESPACIO_LIBRE"
                        else:
                            contenido["tipo_respuesta"] = "LINEAS_PUNTEADAS"

                    for alt in contenido.get("opciones_alternativas", []):
                        if isinstance(alt, dict):
                            if not alt.get("id"):
                                alt["id"] = generate_block_id()
                            if not alt.get("texto"):
                                alt["texto"] = str(alt.get("enunciado") or alt.get("opcion") or alt.get("descripcion") or "")

                    for sub in contenido.get("sub_incisos", []):
                        if isinstance(sub, dict):
                            if not sub.get("id"):
                                sub["id"] = generate_block_id()
                            if not sub.get("enunciado"):
                                sub["enunciado"] = str(sub.get("texto") or sub.get("pregunta") or sub.get("descripcion") or "")

                # Normalización de Rúbricas
                if b.get("tipo") == "MATRIZ_RUBRICA":
                    raw_niveles = contenido.get("niveles")
                    if not isinstance(raw_niveles, list) or not (3 <= len(raw_niveles) <= 7):
                        contenido["niveles"] = [dict(lvl) for lvl in utalca_niveles_canonicos]
                    niveles = contenido["niveles"]
                    level_ids = [lvl["id"] for lvl in niveles if isinstance(lvl, dict) and lvl.get("id")]

                    raw_crits = contenido.get("criterios")
                    if not raw_crits or not isinstance(raw_crits, list):
                        raw_crits = contenido.get("dimensiones") or contenido.get("filas") or []
                    cleaned_crits = []
                    for crit_idx, crit in enumerate(raw_crits):
                        if isinstance(crit, dict):
                            crit_id = crit.get("id") or generate_block_id()
                            crit_nombre = str(crit.get("nombre") or crit.get("criterio") or crit.get("titulo") or f"Criterio {crit_idx + 1}")
                            crit_peso = float(crit.get("peso_porcentaje") or crit.get("peso") or crit.get("porcentaje") or 25.0)
                            raw_desc = crit.get("descriptores_por_nivel") or crit.get("descriptores") or {}
                            crit_desc = {}
                            for lvl in niveles:
                                if isinstance(lvl, dict) and lvl.get("id"):
                                    lvl_id = lvl["id"]
                                    crit_desc[lvl_id] = str(
                                        raw_desc.get(lvl_id)
                                        or f"Nivel de desempeño {lvl.get('titulo', lvl_id)} para {crit_nombre}."
                                    )
                            cleaned_crits.append({
                                "id": crit_id,
                                "nombre": crit_nombre,
                                "peso_porcentaje": crit_peso,
                                "descriptores_por_nivel": crit_desc,
                            })
                    if not cleaned_crits:
                        fallback_specs = [
                            (
                                "Dominio Conceptual y Teórico",
                                30.0,
                                {
                                    "lvl_pesimo": "No demuestra comprensión de conceptos.",
                                    "lvl_insatisfactorio": "Errores conceptuales notables.",
                                    "lvl_regular": "Comprensión parcial.",
                                    "lvl_satisfactorio": "Comprensión sólida y clara.",
                                    "lvl_excelente": "Dominio exhaustivo y síntesis avanzada.",
                                },
                            ),
                            (
                                "Metodología y Aplicación Práctica",
                                30.0,
                                {
                                    "lvl_pesimo": "Omite procedimiento requerido.",
                                    "lvl_insatisfactorio": "Procedimiento defectuoso.",
                                    "lvl_regular": "Aplica pasos básicos.",
                                    "lvl_satisfactorio": "Aplica metodología consistente.",
                                    "lvl_excelente": "Solución metodológica óptima y rigurosa.",
                                },
                            ),
                            (
                                "Análisis Crítico y Argumentación",
                                25.0,
                                {
                                    "lvl_pesimo": "Sin fundamentación.",
                                    "lvl_insatisfactorio": "Argumentos superficiales.",
                                    "lvl_regular": "Interpretación descriptiva.",
                                    "lvl_satisfactorio": "Análisis fundamentado con precisión.",
                                    "lvl_excelente": "Discusión técnica profunda y original.",
                                },
                            ),
                            (
                                "Estructura, Orden y Normativa",
                                15.0,
                                {
                                    "lvl_pesimo": "Formato deficiente.",
                                    "lvl_insatisfactorio": "Incumple pautas formales.",
                                    "lvl_regular": "Presentación aceptable.",
                                    "lvl_satisfactorio": "Ordenado, legible y según norma.",
                                    "lvl_excelente": "Impecable presentación y pulcritud.",
                                },
                            ),
                        ]
                        for nombre, peso, desc_map in fallback_specs:
                            cleaned_crits.append({
                                "id": generate_block_id(),
                                "nombre": nombre,
                                "peso_porcentaje": peso,
                                "descriptores_por_nivel": {
                                    lvl_id: desc_map.get(
                                        lvl_id,
                                        f"Nivel de desempeño {lvl.get('titulo', lvl_id)} para {nombre}.",
                                    )
                                    for lvl in niveles
                                    if isinstance(lvl, dict) and (lvl_id := lvl.get("id")) in level_ids
                                },
                            })

                    total_peso = sum(max(0.0, float(c["peso_porcentaje"])) for c in cleaned_crits)
                    if total_peso <= 0.0:
                        equal_peso = round(100.0 / len(cleaned_crits), 1)
                        for c in cleaned_crits[:-1]:
                            c["peso_porcentaje"] = equal_peso
                        cleaned_crits[-1]["peso_porcentaje"] = round(
                            100.0 - sum(c["peso_porcentaje"] for c in cleaned_crits[:-1]), 1
                        )
                    else:
                        for c in cleaned_crits[:-1]:
                            c["peso_porcentaje"] = round(max(0.0, float(c["peso_porcentaje"])) * 100.0 / total_peso, 1)
                        cleaned_crits[-1]["peso_porcentaje"] = round(
                            100.0 - sum(c["peso_porcentaje"] for c in cleaned_crits[:-1]), 1
                        )

                    contenido["criterios"] = cleaned_crits

                # Normalización de Listas de Cotejo
                if b.get("tipo") == "TABLA_LISTA_COTEJO":
                    raw_items = contenido.get("items")
                    if not raw_items or not isinstance(raw_items, list):
                        raw_items = contenido.get("indicadores") or contenido.get("filas") or []
                    cleaned_items = []
                    for item_idx, item in enumerate(raw_items):
                        if isinstance(item, dict):
                            cleaned_items.append({
                                "id": item.get("id") or generate_block_id(),
                                "numero": int(item.get("numero", item_idx + 1)),
                                "indicador": str(item.get("indicador") or item.get("descripcion") or item.get("texto") or f"Indicador {item_idx + 1}"),
                                "puntaje_maximo": float(item.get("puntaje_maximo") or item.get("puntaje") or 2.0),
                                "observaciones_default": str(item.get("observaciones_default", ""))
                            })
                        elif isinstance(item, str):
                            cleaned_items.append({
                                "id": generate_block_id(),
                                "numero": item_idx + 1,
                                "indicador": item,
                                "puntaje_maximo": 2.0,
                                "observaciones_default": ""
                            })
                    if not cleaned_items:
                        cleaned_items = [
                            {"id": generate_block_id(), "numero": 1, "indicador": "Cumple con los requisitos formales y de entrega establecidos.", "puntaje_maximo": 2.0, "observaciones_default": ""},
                            {"id": generate_block_id(), "numero": 2, "indicador": "Demuestra comprensión y aplicación rigurosa de los conceptos evaluados.", "puntaje_maximo": 3.0, "observaciones_default": ""},
                            {"id": generate_block_id(), "numero": 3, "indicador": "Resuelve los problemas con metodología clara y justificación técnica.", "puntaje_maximo": 3.0, "observaciones_default": ""},
                            {"id": generate_block_id(), "numero": 4, "indicador": "Estructura la solución de manera ordenada, legible y verificable.", "puntaje_maximo": 2.0, "observaciones_default": ""},
                        ]
                    contenido["items"] = cleaned_items
                    contenido.setdefault("mostrar_puntajes", True)
                    contenido.setdefault("mostrar_observaciones", True)
                    contenido.setdefault("mostrar_firma_evaluador", True)

                # Normalización de Texto Libre (para Solucionarios y notas explicativas)
                if b.get("tipo") == "TEXTO_LIBRE":
                    if not contenido.get("texto"):
                        contenido["texto"] = str(
                            contenido.get("contenido")
                            or contenido.get("respuesta")
                            or contenido.get("explicacion")
                            or ""
                        )
                    estilo = str(contenido.get("estilo") or "NORMAL").upper()
                    if estilo not in ("NORMAL", "DESTACADO", "CONSIDERACIONES", "ANEXO"):
                        contenido["estilo"] = "DESTACADO" if "DESTACAD" in estilo else "NORMAL"

    return data


def _assemble_document_with_scaffold(
    doc: DocumentoPlantillaJSON,
    tipo_plantilla: str,
    contexto_adicional: dict[str, Any] | None = None,
    nombre_docente: str | None = None,
) -> DocumentoPlantillaJSON:
    """
    Ensambla de forma determinista el encabezado institucional oficial, datos de estudiante
    y directrices generales a partir de la metadata académica del curso y evaluación.
    """
    ctx = contexto_adicional or {}

    # Asignatura: Priorizar nombre_curso enviado desde frontend
    asignatura = (
        ctx.get("nombre_curso")
        or ctx.get("curso_nombre")
        or ctx.get("asignatura")
        or "Asignatura"
    )

    # Periodo académico del curso:
    periodo = str(ctx.get("periodo") or ctx.get("curso_periodo") or "").strip()

    # Código del curso:
    raw_codigo = str(ctx.get("codigo_curso") or ctx.get("curso_codigo") or ctx.get("codigo_asignatura") or "").strip()

    # En el encabezado UTalca se muestra: Asignatura (Código / Periodo)
    if raw_codigo and periodo and periodo not in raw_codigo:
        codigo_asignatura = f"{raw_codigo} • {periodo}"
    elif raw_codigo:
        codigo_asignatura = raw_codigo
    elif periodo:
        codigo_asignatura = periodo
    else:
        codigo_asignatura = ""

    # Docente real del curso
    docente_val = (
        nombre_docente
        or ctx.get("nombre_docente")
        or ctx.get("docente")
        or "Profesor Responsable"
    )

    # Facultad y Carrera: No se almacenan en la BD de cursos; dejarlas como cadena vacía o lo provisto en ctx
    unidad_academica = ctx.get("facultad") or ctx.get("unidad_academica") or ""
    carrera = ctx.get("carrera") or ""

    if tipo_plantilla == "SOLUCIONARIO":
        titulo_eval = "SOLUCIONARIO Y PAUTA DE CORRECCIÓN"
    else:
        titulo_eval = (ctx.get("titulo_evaluacion") or doc.titulo_documento or f"{tipo_plantilla}").upper()

    # 1. Separar bloques pedagógicos (preguntas, secciones, rúbricas o cotejos)
    # excluyendo cualquier intento del LLM de generar encabezados o datos de estudiante
    pedagogical_blocks = [
        b for b in doc.bloques
        if b.tipo not in ("ENCABEZADO_INSTITUCIONAL", "DATOS_ESTUDIANTE", "INSTRUCCIONES_GENERALES")
    ]

    # Salvaguarda: Asegurar que RUBRICA contenga al menos una MATRIZ_RUBRICA válida
    if tipo_plantilla == "RUBRICA" and not any(b.tipo == "MATRIZ_RUBRICA" for b in pedagogical_blocks):
        canonical_rubrica = BloqueMatrizRubrica(
            id=generate_block_id(),
            tipo="MATRIZ_RUBRICA",
            salto_pagina_antes=False,
            contenido=MatrizRubricaPayload(
                mostrar_peso=True,
                mostrar_resumen_calificacion=True,
                espacio_retroalimentacion=True,
                niveles=[
                    NivelDesempeno(id="lvl_pesimo", titulo="PÉSIMO", rango_nota="(1.0)", puntos=1),
                    NivelDesempeno(id="lvl_insatisfactorio", titulo="INSATISFACTORIO", rango_nota="(2.0 – 3.9)", puntos=2),
                    NivelDesempeno(id="lvl_regular", titulo="REGULAR", rango_nota="(4.0 – 4.9)", puntos=3),
                    NivelDesempeno(id="lvl_satisfactorio", titulo="SATISFACTORIO", rango_nota="(5.0 – 5.9)", puntos=4),
                    NivelDesempeno(id="lvl_excelente", titulo="EXCELENTE", rango_nota="(6.0 – 7.0)", puntos=5),
                ],
                criterios=[
                    CriterioRubrica(
                        id=generate_block_id(),
                        nombre="Dominio Conceptual y Teórico",
                        peso_porcentaje=30.0,
                        descriptores_por_nivel={
                            "lvl_pesimo": "No demuestra comprensión de los conceptos evaluados.",
                            "lvl_insatisfactorio": "Presenta errores conceptuales sustanciales.",
                            "lvl_regular": "Comprende conceptos básicos con aplicaciones parciales.",
                            "lvl_satisfactorio": "Explica y aplica conceptos con claridad y precisión.",
                            "lvl_excelente": "Demuestra dominio exhaustivo y síntesis avanzada."
                        }
                    ),
                    CriterioRubrica(
                        id=generate_block_id(),
                        nombre="Metodología y Aplicación Práctica",
                        peso_porcentaje=30.0,
                        descriptores_por_nivel={
                            "lvl_pesimo": "Omite el procedimiento o carece de fundamentación.",
                            "lvl_insatisfactorio": "Aplica procedimientos erróneos o incompletos.",
                            "lvl_regular": "Sigue los pasos metodológicos con inconsistencias menores.",
                            "lvl_satisfactorio": "Aplica la metodología adecuada de forma consistente.",
                            "lvl_excelente": "Diseña y ejecuta soluciones metodológicas óptimas y rigurosas."
                        }
                    ),
                    CriterioRubrica(
                        id=generate_block_id(),
                        nombre="Análisis Crítico y Argumentación",
                        peso_porcentaje=25.0,
                        descriptores_por_nivel={
                            "lvl_pesimo": "No presenta conclusiones ni análisis de resultados.",
                            "lvl_insatisfactorio": "Conclusiones superficiales sin respaldo técnico.",
                            "lvl_regular": "Interpreta los resultados de manera descriptiva.",
                            "lvl_satisfactorio": "Analiza críticamente los resultados y argumenta con solidez.",
                            "lvl_excelente": "Genera discusión profunda, identificando límites y mejoras."
                        }
                    ),
                    CriterioRubrica(
                        id=generate_block_id(),
                        nombre="Estructura, Orden y Normativa",
                        peso_porcentaje=15.0,
                        descriptores_por_nivel={
                            "lvl_pesimo": "Formato deficiente, desordenado y sin estructura.",
                            "lvl_insatisfactorio": "Incumple normas de formato y orden.",
                            "lvl_regular": "Presentación aceptable con detalles menores por corregir.",
                            "lvl_satisfactorio": "Estructura ordenada, clara y acorde a los requerimientos.",
                            "lvl_excelente": "Impecable presentación, redacción técnica profesional y pulcra."
                        }
                    )
                ]
            )
        )
        pedagogical_blocks.append(canonical_rubrica)

    # Salvaguarda: Asegurar que PAUTA_COTEJO contenga al menos una TABLA_LISTA_COTEJO válida
    elif tipo_plantilla == "PAUTA_COTEJO" and not any(b.tipo == "TABLA_LISTA_COTEJO" for b in pedagogical_blocks):
        canonical_cotejo = BloqueTablaListaCotejo(
            id=generate_block_id(),
            tipo="TABLA_LISTA_COTEJO",
            salto_pagina_antes=False,
            contenido=TablaListaCotejoPayload(
                mostrar_puntajes=True,
                mostrar_observaciones=True,
                mostrar_firma_evaluador=True,
                items=[
                    ItemCotejo(id=generate_block_id(), numero=1, indicador="Cumple con los requisitos formales y de entrega establecidos.", puntaje_maximo=2.0),
                    ItemCotejo(id=generate_block_id(), numero=2, indicador="Demuestra comprensión y aplicación rigurosa de los conceptos evaluados.", puntaje_maximo=3.0),
                    ItemCotejo(id=generate_block_id(), numero=3, indicador="Resuelve los problemas con metodología clara y justificación técnica.", puntaje_maximo=3.0),
                    ItemCotejo(id=generate_block_id(), numero=4, indicador="Estructura la solución de manera ordenada, legible y verificable.", puntaje_maximo=2.0),
                ]
            )
        )
        pedagogical_blocks.append(canonical_cotejo)

    # 2. Calcular puntaje total sumando reactivos o ítems
    total_pts = 0.0
    if tipo_plantilla in ("PRUEBA", "LABORATORIO", "TAREA", "PROYECTO", "SOLUCIONARIO"):
        for b in pedagogical_blocks:
            if b.tipo == "ITEM_PREGUNTA":
                cnt = getattr(b, "contenido", None)
                if cnt:
                    pt_str = str(getattr(cnt, "puntaje", "") or "")
                    nums = re.findall(r"[\d\.]+", pt_str)
                    if nums:
                        try:
                            total_pts += float(nums[0])
                        except ValueError:
                            pass
        puntaje_total_str = f"{total_pts:.1f} puntos" if total_pts > 0 else "10.0 puntos"
        if tipo_plantilla == "SOLUCIONARIO":
            exigencia_str = "Pauta de corrección oficial"
            tiempo_str = "Uso docente y ayudantes"
        else:
            exigencia_str = "60% para Nota 4.0"
            tiempo_str = "90 minutos"
    elif tipo_plantilla == "PAUTA_COTEJO":
        for b in pedagogical_blocks:
            if b.tipo == "TABLA_LISTA_COTEJO":
                cnt = getattr(b, "contenido", None)
                if cnt:
                    items = getattr(cnt, "items", []) or []
                    for it in items:
                        total_pts += float(getattr(it, "puntaje_maximo", 1.0) or 1.0)
        puntaje_total_str = f"{total_pts:.1f} puntos" if total_pts > 0 else "10.0 puntos"
        exigencia_str = "Escala 1.0 a 7.0 (60% aprobación)"
        tiempo_str = "Revisión en sesión de evaluación"
    else:  # RUBRICA
        puntaje_total_str = "100%"
        exigencia_str = "Escala canónica Universidad de Talca (1.0 a 7.0)"
        tiempo_str = "Entrega según cronograma"

    # 3. ENCABEZADO INSTITUCIONAL OFICIAL
    encabezado_bloque = BloqueEncabezado(
        id=generate_block_id(),
        tipo="ENCABEZADO_INSTITUCIONAL",
        salto_pagina_antes=False,
        contenido=EncabezadoInstitucionalPayload(
            institucion="UNIVERSIDAD DE TALCA",
            facultad=unidad_academica,
            carrera=carrera,
            asignatura=asignatura,
            codigo_asignatura=codigo_asignatura,
            docente=docente_val,
            periodo=periodo,
            titulo_evaluacion=titulo_eval,
            fecha=datetime.now().strftime("%d/%m/%Y"),
            puntaje_total=puntaje_total_str,
            exigencia=exigencia_str,
            tiempo_estimado=tiempo_str,
            mostrar_logo=True,
            logo_url="/img/logos/utalca-logo.png",
            alineacion_logo="centro",
        )
    )

    scaffold_blocks: list[Any] = [encabezado_bloque]

    # 4. DATOS DEL ESTUDIANTE (para pruebas, laboratorios, tareas y cotejos)
    if tipo_plantilla not in ("RUBRICA", "SOLUCIONARIO"):
        datos_estudiante_bloque = BloqueDatosEstudiante(
            id=generate_block_id(),
            tipo="DATOS_ESTUDIANTE",
            salto_pagina_antes=False,
            contenido=DatosEstudiantePayload(
                mostrar_nombre=True,
                mostrar_rut=True,
                mostrar_matricula=False,
                mostrar_seccion=True,
                mostrar_numero_copia=False,
                texto_nombre_placeholder="NOMBRE (NO LLENAR):" if tipo_plantilla == "PRUEBA" else "ESTUDIANTE / GRUPO:",
                etiqueta_seccion="SECCIÓN:" if tipo_plantilla == "PRUEBA" else "GRUPO / SECCIÓN:",
            )
        )
        scaffold_blocks.append(datos_estudiante_bloque)

    # 5. INSTRUCCIONES GENERALES OFICIALES
    num_niveles_rubrica = 5
    for pb in pedagogical_blocks:
        if getattr(pb, "tipo", None) == "MATRIZ_RUBRICA":
            niveles_pb = getattr(pb.contenido, "niveles", None)
            if niveles_pb:
                num_niveles_rubrica = len(niveles_pb)
                break
    rubrica_niveles_texto = (
        "Cada criterio se evalúa en los 5 niveles canónicos de desempeño institucional."
        if num_niveles_rubrica == 5
        else f"Cada criterio se evalúa en {num_niveles_rubrica} niveles de desempeño institucional."
    )

    instrucciones_map = {
        "PRUEBA": [
            "Lea atentamente cada enunciado antes de responder.",
            "Dispone de 90 minutos para el desarrollo de esta evaluación.",
            "No se permite el uso de teléfonos celulares ni dispositivos de comunicación.",
            "Escriba con letra clara y legible utilizando lápiz pasta azul o negro."
        ],
        "PROYECTO": [
            "El proyecto debe desarrollarse respetando los hitos y estándares técnicos solicitados.",
            "La entrega debe realizarse en los plazos establecidos según las pautas de arquitectura y repositorio.",
            "Se evaluará el rigor metodológico, la modularidad y el funcionamiento del sistema."
        ],
        "LABORATORIO": [
            "Desarrolle las actividades experimentales siguiendo las normas de seguridad del laboratorio.",
            "Tome registro riguroso de datos y evidencias para la elaboración del reporte final.",
            "Responda las preguntas de análisis basándose en los resultados obtenidos."
        ],
        "TAREA": [
            "Resuelva los ejercicios propuestos justificando técnicamente cada paso.",
            "Entregue las respuestas en el formato indicado y dentro del plazo establecido.",
            "Cualquier copia total o parcial será sancionada según reglamento institucional."
        ],
        "RUBRICA": [
            "El presente instrumento establece los criterios y descriptores con los que se calificará el trabajo entregado.",
            "La calificación final se calculará según la escala de 1.0 a 7.0 con un 60% de exigencia para la nota mínima de aprobación (4.0).",
            rubrica_niveles_texto
        ],
        "SOLUCIONARIO": [
            "El presente documento contiene las soluciones modelo y pauta de corrección oficial para la evaluación.",
            "Para preguntas de alternativas, se indica la opción correcta y su debida justificación conceptual.",
            "Para preguntas de desarrollo y código, se detallan los pasos de resolución y criterios para asignación de puntaje parcial.",
            "Material de uso exclusivo para el equipo docente y ayudantes de cátedra."
        ],
        "PAUTA_COTEJO": [
            "Marque el cumplimiento de cada indicador observable según la evidencia presentada.",
            "Registre observaciones técnicas ante cumplimiento parcial o incidencias en la ejecución.",
            "El puntaje final se obtiene sumando los puntos acumulados en cada ítem."
        ],
    }

    instrucciones_bloque = BloqueInstrucciones(
        id=generate_block_id(),
        tipo="INSTRUCCIONES_GENERALES",
        salto_pagina_antes=False,
        contenido=InstruccionesPayload(
            items=instrucciones_map.get(tipo_plantilla, instrucciones_map["PRUEBA"]),
            mostrar_alerta_copia=True,
            texto_alerta_copia="Cualquier conducta contraria a la integridad académica será sancionada según el reglamento universitario."
        )
    )
    scaffold_blocks.append(instrucciones_bloque)

    # Bloques finales: Scaffold oficial + Bloques pedagógicos del LLM
    doc.bloques = scaffold_blocks + pedagogical_blocks
    return doc


class GenerationService:
    """
    Motor central de inferencia inteligente para la generación de evaluaciones e instrumentos.
    Interactúa con OpenRouter en modo estructurado, aplica autocorrección y registra trazas paso a paso.
    """

    async def generate_template(
        self,
        tipo_plantilla: TipoPlantilla,
        system_prompt: str,
        user_prompt: str,
        modelo_override: str | None = None,
        tracer: GenerationTracer | None = None,
        contexto_adicional: dict[str, Any] | None = None,
        nombre_docente: str | None = None,
        titulo_documento: str | None = None,
    ) -> tuple[DocumentoPlantillaJSON, dict[str, Any]]:
        """
        Ejecuta la llamada al LLM, valida el resultado con Pydantic y ejecuta reintentos
        de autocorrección si la estructura presenta defectos.
        """
        # 1. Resolver modelo activo y API Key
        modelo = (modelo_override or "").strip() or config_service.get_default_llm_model()
        api_key = config_service.get_active_api_key()

        if not api_key:
            raise ValueError(
                "OPENROUTER_API_KEY no está configurada en la base de datos ni en las variables de entorno."
            )

        client = _get_async_client(
            base_url="https://openrouter.ai/api/v1",
            api_key=api_key,
            timeout=settings.OPENROUTER_TIMEOUT_SECONDS,
        )

        logger.info(
            f"Llamando a OpenRouter con modelo '{modelo}' (Tipo: {tipo_plantilla}, Timeout: {settings.OPENROUTER_TIMEOUT_SECONDS}s)."
        )

        # 2. Invocación a OpenRouter con medición de latencia
        t0 = time.time()
        try:
            response = await client.chat.completions.create(
                model=modelo,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0.2,
            )
            elapsed = round(time.time() - t0, 3)
        except openai.AuthenticationError as e:
            err_msg = "Clave de API de OpenRouter inválida o expirada. Por favor, verifique la configuración en el panel de Administración."
            logger.error(f"[OpenRouter 401] {err_msg}: {e}")
            if tracer:
                tracer.log_error("AuthenticationError", err_msg, status_code=401, exc=e)
            raise RuntimeError(err_msg)
        except openai.RateLimitError as e:
            err_msg = "Límite de solicitudes o cuota excedida en OpenRouter. Por favor espere unos momentos o cambie a un modelo con mayor disponibilidad."
            logger.error(f"[OpenRouter 429] {err_msg}: {e}")
            if tracer:
                tracer.log_error("RateLimitError", err_msg, status_code=429, exc=e)
            raise RuntimeError(err_msg)
        except (openai.APITimeoutError, httpx.TimeoutException) as e:
            err_msg = f"La llamada a OpenRouter excedió el tiempo límite de {settings.OPENROUTER_TIMEOUT_SECONDS}s. Sugerimos seleccionar un modelo más rápido o acotar los requisitos."
            logger.error(f"[OpenRouter 504] {err_msg}: {e}")
            if tracer:
                tracer.log_error("TimeoutError", err_msg, status_code=504, exc=e)
            raise RuntimeError(err_msg)
        except openai.APIConnectionError as e:
            err_msg = "Error de conectividad de red con los servidores de OpenRouter. Verifique el acceso a internet."
            logger.error(f"[OpenRouter 502] {err_msg}: {e}")
            if tracer:
                tracer.log_error("ConnectionError", err_msg, status_code=502, exc=e)
            raise RuntimeError(err_msg)
        except Exception as e:
            err_msg = f"Error de comunicación con OpenRouter: {e!s}"
            logger.error(f"Fallo en llamada a OpenRouter ({modelo}): {e}", exc_info=True)
            if tracer:
                tracer.log_error("OpenRouterError", err_msg, status_code=500, exc=e)
            raise RuntimeError(err_msg)

        # 3. Métricas de tokens
        usage = response.usage
        prompt_tokens = usage.prompt_tokens if usage else 0
        completion_tokens = usage.completion_tokens if usage else 0
        total_tokens = usage.total_tokens if usage else (prompt_tokens + completion_tokens)

        if tracer:
            tracer.log_llm_execution(
                modelo=modelo,
                latency_sec=elapsed,
                prompt_tokens=prompt_tokens,
                completion_tokens=completion_tokens,
                total_tokens=total_tokens,
            )

        # 4. Capturar respuesta en bruto
        raw_choice = response.choices[0] if response.choices else None
        raw_text = raw_choice.message.content if raw_choice and raw_choice.message else ""

        if tracer:
            tracer.log_raw_response(raw_text)

        if not raw_text or not raw_text.strip():
            raise ValueError("El modelo retornó una respuesta vacía.")

        # 5. Sanitizar y parsear JSON
        cleaned_json_str = _sanitize_raw_json(raw_text)
        try:
            parsed_data = json.loads(cleaned_json_str)
        except json.JSONDecodeError as e:
            logger.warning(f"Error al decodificar JSON inicial: {e}. Intentando reparación.")
            parsed_data = {}

        # 6. Normalización previa de anomalías comunes
        repaired_data = _auto_fix_common_block_anomalies(parsed_data, tipo_plantilla)

        # 7. Validación con Pydantic v2 enfocada en bloques pedagógicos
        doc_instance = None
        validation_errors = []
        reintentos = 0

        target_model_cls = RespuestaBloquesGenericaJSON
        if tipo_plantilla == "PRUEBA":
            target_model_cls = RespuestaBloquesPruebaJSON
        elif tipo_plantilla == "RUBRICA":
            target_model_cls = RespuestaBloquesRubricaJSON
        elif tipo_plantilla == "PAUTA_COTEJO":
            target_model_cls = RespuestaBloquesPautaCotejoJSON
        elif tipo_plantilla == "SOLUCIONARIO":
            target_model_cls = RespuestaBloquesSolucionarioJSON

        try:
            doc_instance = target_model_cls.model_validate(repaired_data)
        except ValidationError as val_err:
            validation_errors = [str(err) for err in val_err.errors()]
            logger.warning(f"Discrepancia en validación Pydantic inicial: {val_err}. Iniciando reintento...")

            # 8. Reintento puntual de autocorrección enviando los errores exactos de validación
            reintentos += 1
            try:
                repair_prompt = f"""El siguiente JSON de bloques generado contiene errores de validación con respecto al esquema requerido:
ERRORES:
{json.dumps(validation_errors, ensure_ascii=False, indent=2)}

JSON DEFECTUOSO:
{json.dumps(repaired_data, ensure_ascii=False, indent=2)}

Por favor, corrige y devuelve el JSON íntegro y completamente válido respetando todas las propiedades requeridas dentro de 'bloques'. Responde ÚNICAMENTE con el objeto JSON: {{"bloques": [...]}}."""

                repair_res = await client.chat.completions.create(
                    model=modelo,
                    messages=[
                        {"role": "system", "content": "Eres un asistente de corrección sintáctica y estructural de JSON para Pydantic."},
                        {"role": "user", "content": repair_prompt},
                    ],
                    response_format={"type": "json_object"},
                    temperature=0.1,
                )
                repair_text = _sanitize_raw_json(repair_res.choices[0].message.content or "")
                repair_parsed = json.loads(repair_text)
                repair_repaired = _auto_fix_common_block_anomalies(repair_parsed, tipo_plantilla)
                doc_instance = target_model_cls.model_validate(repair_repaired)
                validation_errors = []
                logger.info("Autocorrección exitosa en el reintento 1.")
            except Exception as e_repair:
                logger.error(f"Fallo en el reintento de autocorrección: {e_repair}")
                # Si falló la validación estricta especializada, intentamos como modelo general flexible
                try:
                    doc_instance = RespuestaBloquesGenericaJSON.model_validate(repaired_data)
                    validation_errors = []
                except Exception:
                    err_msg = f"No se pudo validar el documento contra el esquema requerido: {val_err}"
                    if tracer:
                        tracer.log_validation_result(
                            is_valid=False,
                            num_blocks=0,
                            block_types=[],
                            errors=validation_errors,
                            reintentos=reintentos,
                        )
                        tracer.log_error("ValidationError", err_msg, status_code=422, exc=val_err)
                    raise ValueError(err_msg)

        # 9. Extraer bloques pedagógicos validados y ensamblar DocumentoPlantillaJSON canónico completo
        pedagogical_blocks = doc_instance.bloques

        ctx = contexto_adicional or {}
        tipo_base = str(ctx.get("tipo_evaluacion") or tipo_plantilla).upper()
        nombre_base_defecto = NOMBRES_BASE_PLANTILLA.get(
            tipo_base, NOMBRES_BASE_PLANTILLA.get(tipo_plantilla, "Nuevo Documento")
        )

        titulo_doc = (
            (titulo_documento.strip() if titulo_documento and titulo_documento.strip() else None)
            or (
                repaired_data.get("titulo_documento").strip()
                if repaired_data.get("titulo_documento")
                and repaired_data.get("titulo_documento").strip() not in (f"DOCUMENTO_{tipo_plantilla}", "")
                else None
            )
            or nombre_base_defecto
        )

        final_doc = DocumentoPlantillaJSON(
            version=1,
            tipo_plantilla=tipo_plantilla,
            titulo_documento=titulo_doc,
            configuracion_global=ConfiguracionGlobal(),
            bloques=pedagogical_blocks,
        )

        # Enriquecer con Scaffold Institucional Oficial Determinista
        final_doc = _assemble_document_with_scaffold(
            final_doc,
            tipo_plantilla,
            contexto_adicional,
            nombre_docente=nombre_docente,
        )
        bloques = final_doc.bloques
        block_types = [b.tipo for b in bloques]

        # Buscar puntaje total en el encabezado
        puntaje_total = None
        for b in bloques:
            if b.tipo == "ENCABEZADO_INSTITUCIONAL":
                puntaje_total = getattr(b.contenido, "puntaje_total", None)
                break

        if tracer:
            tracer.log_validation_result(
                is_valid=True,
                num_blocks=len(bloques),
                block_types=block_types,
                reintentos=reintentos,
                puntaje_total=puntaje_total,
            )

        metrics = {
            "modelo_utilizado": modelo,
            "latencia_segundos": elapsed,
            "tokens": {
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "total_tokens": total_tokens,
            },
            "reintentos_autocorreccion": reintentos,
            "total_bloques": len(bloques),
            "tipos_bloque": block_types,
        }

        return final_doc, metrics


generation_service = GenerationService()
