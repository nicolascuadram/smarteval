import json
import logging
import os
import time
import traceback
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Union

from core.config import settings

logger = logging.getLogger("smarteval.trace")
logger.setLevel(logging.INFO)

DIVIDER_MAIN = "=" * 80
DIVIDER_SUB = "-" * 80


class GenerationTracer:
    """
    Servicio de trazabilidad y observabilidad paso a paso para el ciclo de vida
    de generación inteligente de evaluaciones e instrumentos.
    Emite bitácoras visuales formateadas a consola, genera resúmenes para la API
    y almacena registros persistentes completos (JSON y Markdown) en disco.
    """

    def __init__(self, eval_id: str, tipo_generacion: str, request_id: Optional[str] = None):
        self.eval_id = str(eval_id)
        self.tipo_generacion = tipo_generacion.upper()
        self.request_id = request_id or f"req_{int(time.time() * 1000)}"
        self.start_time = time.time()
        self.events: List[Dict[str, Any]] = []
        self.trace_data: Dict[str, Any] = {
            "metadata": {
                "request_id": self.request_id,
                "eval_id": self.eval_id,
                "tipo_generacion": self.tipo_generacion,
                "timestamp_inicio": datetime.now().isoformat(),
                "timestamp_fin": None,
                "tiempo_total_segundos": 0.0,
                "estado_final": "EN_PROCESO",
                "modelo_solicitado": None,
                "modelo_utilizado": None,
            },
            "steps": {},
            "error": None,
        }

    def _record_event(self, step_name: str, payload: Dict[str, Any]) -> None:
        event = {
            "step": step_name,
            "timestamp": time.time(),
            "elapsed_sec": round(time.time() - self.start_time, 3),
            "payload": payload,
        }
        self.events.append(event)
        self.trace_data["steps"][step_name] = payload

    def log_request_received(
        self,
        instrucciones: str,
        modelo: str,
        num_preguntas: Optional[int] = None,
        modalidad: Optional[str] = None,
        tipo_evaluacion: Optional[str] = None,
        tipo_instrumento: Optional[str] = None,
        contexto_adicional: Optional[Dict[str, Any]] = None,
    ) -> None:
        """Paso 1: Solicitud recibida y parámetros iniciales completos."""
        self.trace_data["metadata"]["modelo_solicitado"] = modelo
        payload = {
            "modelo": modelo,
            "instrucciones": instrucciones,
            "tipo_evaluacion": tipo_evaluacion,
            "num_preguntas": num_preguntas,
            "modalidad": modalidad,
            "tipo_instrumento": tipo_instrumento,
            "contexto_adicional": contexto_adicional or {},
        }
        self._record_event("1_solicitud_recibida", payload)

        logger.info(DIVIDER_MAIN)
        logger.info(f"[SMARTEVAL TRACE] PASO 1: SOLICITUD DE GENERACIÓN RECIBIDA ({self.tipo_generacion})")
        logger.info(f"  • ID Evaluación: {self.eval_id} | Request ID: {self.request_id}")
        logger.info(f"  • Modelo Solicitado: {modelo}")
        if self.tipo_generacion == "EVALUACION":
            logger.info(f"  • Tipo: {tipo_evaluacion or 'PRUEBA'} | Preguntas: {num_preguntas or 'Dinámicas'} | Modalidad: {modalidad or 'MIXTA'}")
        elif self.tipo_generacion == "INSTRUMENTO":
            logger.info(f"  • Tipo Instrumento: {tipo_instrumento or 'RUBRICA'}")
        if instrucciones:
            logger.info(f"  • Instrucciones Docente: \"{instrucciones[:120]}{'...' if len(instrucciones) > 120 else ''}\"")
        logger.info(DIVIDER_SUB)

    def log_rag_retrieval(
        self,
        query: str,
        embedding_dim: int,
        raw_candidates_count: int,
        selected_chunks: List[Dict[str, Any]],
        lambda_param: float = 0.65,
        no_context_fallback: bool = False,
        transformed_query: Optional[str] = None,
        retrieval_mode: str = "HYBRID_RRF_SMALL_TO_BIG",
    ) -> None:
        """Paso 2: Búsqueda híbrida RAG V2 (Dense + BM25 con RRF) y Small-to-Big con almacenamiento íntegro."""
        payload = {
            "query": query,
            "transformed_query": transformed_query or query,
            "retrieval_mode": retrieval_mode,
            "embedding_dim": embedding_dim,
            "candidatos_recuperados": raw_candidates_count,
            "seleccionados_mmr": len(selected_chunks),
            "lambda_mmr": lambda_param,
            "no_context_fallback": no_context_fallback,
            "chunks": selected_chunks,  # Texto íntegro preservado
        }
        self._record_event("2_recuperacion_rag", payload)

        logger.info(f"[SMARTEVAL TRACE] PASO 2: RECUPERACIÓN RAG V2 ({retrieval_mode})")
        if no_context_fallback:
            logger.info("  ⚠️ No se encontraron documentos indexados en el contexto de la evaluación.")
            logger.info("  • Modo Inferencia: Zero-Shot pedagógico basado en la instrucción del docente.")
        else:
            if transformed_query and transformed_query != query:
                logger.info(f"  • Query Docente: \"{query[:80]}...\"")
                logger.info(f"  • Query Transformada (HyDE): \"{transformed_query[:100]}...\"")
            logger.info(f"  • Vector Query generado: {embedding_dim} dimensiones.")
            logger.info(f"  • Chunks candidatos en pgvector: {raw_candidates_count}")
            logger.info(f"  • Fragmentos finales ensamblados: {len(selected_chunks)}")
            for idx, c in enumerate(selected_chunks, 1):
                doc_name = c.get("nombre_archivo", "archivo")
                chunk_idx = c.get("chunk_idx", "?")
                score = round(c.get("similarity", 0.0), 4)
                preview = c.get("content", "").replace("\n", " ")[:90]
                logger.info(f"    [{idx}] Score: {score} | {doc_name} (Chunk {chunk_idx}): \"{preview}...\"")
        logger.info(DIVIDER_SUB)

    def log_base_document(
        self,
        nombre: str,
        fuente: str,
        archivo_id: Optional[str] = None,
        contenido_texto: str = "",
        resumen_preguntas: str = "",
    ) -> None:
        """Paso 2 (Alternativo para Instrumentos): Resolución del documento base."""
        payload = {
            "nombre_documento": nombre,
            "fuente_resolucion": fuente,
            "archivo_id": archivo_id,
            "longitud_texto": len(contenido_texto),
            "contenido_completo": contenido_texto,
            "resumen_preguntas": resumen_preguntas,
        }
        self._record_event("2_documento_base_resuelto", payload)

        logger.info(f"[SMARTEVAL TRACE] PASO 2: DOCUMENTO BASE RESUELTO PARA INSTRUMENTO")
        logger.info(f"  • Documento: {nombre} ({fuente})")
        logger.info(f"  • Longitud de texto extraído: {len(contenido_texto)} caracteres")
        logger.info(DIVIDER_SUB)

    def log_prompt_assembled(
        self,
        system_prompt: str,
        user_prompt: str,
        schema_name: str,
    ) -> None:
        """Paso 3: Ensamblado de prompts con almacenamiento del texto 100% íntegro."""
        payload = {
            "schema_name": schema_name,
            "system_prompt_length": len(system_prompt),
            "user_prompt_length": len(user_prompt),
            "system_prompt": system_prompt,  # Texto COMPLETO
            "user_prompt": user_prompt,      # Texto COMPLETO
        }
        self._record_event("3_prompt_ensamblado", payload)

        logger.info(f"[SMARTEVAL TRACE] PASO 3: PROMPTS ENSAMBLADOS PARA OPENROUTER")
        logger.info(f"  • Esquema Pydantic Especializado: {schema_name}")
        logger.info(f"  • Longitud System Prompt: {len(system_prompt)} caracteres")
        logger.info(f"  • Longitud User Prompt: {len(user_prompt)} caracteres")
        logger.info(DIVIDER_SUB)

    def log_llm_execution(
        self,
        modelo: str,
        latency_sec: float,
        prompt_tokens: int = 0,
        completion_tokens: int = 0,
        total_tokens: int = 0,
    ) -> None:
        """Paso 4: Invocación a OpenRouter y métricas."""
        self.trace_data["metadata"]["modelo_utilizado"] = modelo
        payload = {
            "modelo": modelo,
            "latencia_segundos": latency_sec,
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "total_tokens": total_tokens,
        }
        self._record_event("4_invocacion_llm", payload)

        logger.info(f"[SMARTEVAL TRACE] PASO 4: RESPUESTA RECIBIDA DESDE OPENROUTER")
        logger.info(f"  • Modelo Utilizado: {modelo}")
        logger.info(f"  • Tiempo de Inferencia: {latency_sec:.2f} segundos")
        logger.info(
            f"  • Consumo Tokens: Prompt: {prompt_tokens} | Completion: {completion_tokens} | Total: {total_tokens}"
        )
        logger.info(DIVIDER_SUB)

    def log_raw_response(self, raw_text: str) -> None:
        """Paso 5: Contenido en bruto sin truncar devuelto por el LLM."""
        payload = {
            "length": len(raw_text),
            "raw_text": raw_text,  # Texto COMPLETO sin truncar
        }
        self._record_event("5_respuesta_raw", payload)

        clean_preview = raw_text.replace("\n", " ")[:200]
        logger.info(f"[SMARTEVAL TRACE] PASO 5: RESPUESTA RAW DEL LLM (Longitud: {len(raw_text)} chars)")
        logger.info(f"  • Vista preliminar: \"{clean_preview}...\"")
        logger.info(DIVIDER_SUB)

    def log_validation_result(
        self,
        is_valid: bool,
        num_blocks: int,
        block_types: List[str],
        errors: Optional[List[str]] = None,
        reintentos: int = 0,
        puntaje_total: Optional[Union[str, float]] = None,
        sanitized_summary: Optional[Dict[str, Any]] = None,
    ) -> None:
        """Paso 6: Validación Pydantic y sanitización con detalle de bloques."""
        payload = {
            "is_valid": is_valid,
            "num_bloques": num_blocks,
            "tipos_bloque": block_types,
            "reintentos": reintentos,
            "errores": errors or [],
            "puntaje_total": str(puntaje_total) if puntaje_total is not None else None,
            "sanitized_summary": sanitized_summary or {},
        }
        self._record_event("6_validacion_pydantic", payload)

        logger.info(f"[SMARTEVAL TRACE] PASO 6: VALIDACIÓN PYDANTIC Y AUTOCORRECCIÓN")
        status_str = "✅ EXITOSA" if is_valid else "❌ FALLIDA"
        logger.info(f"  • Estado Validación: {status_str} | Reintentos de sanitización: {reintentos}")
        if is_valid:
            logger.info(f"  • Bloques generados ({num_blocks}): {', '.join(block_types)}")
            if puntaje_total:
                logger.info(f"  • Puntaje global calculado: {puntaje_total}")
        else:
            logger.warning(f"  • Errores detectados: {errors}")
        logger.info(DIVIDER_MAIN)

    def log_error(
        self,
        error_type: str,
        message: str,
        status_code: int = 500,
        exc: Optional[Exception] = None,
    ) -> None:
        """Registra un fallo en el ciclo de vida de la petición con stack trace."""
        tb_str = traceback.format_exc() if exc else ""
        error_payload = {
            "error_type": error_type,
            "message": message,
            "status_code": status_code,
            "traceback": tb_str,
            "timestamp": datetime.now().isoformat(),
        }
        self.trace_data["error"] = error_payload
        self._record_event("error_generacion", error_payload)

        logger.error(DIVIDER_MAIN)
        logger.error(f"[SMARTEVAL TRACE] ❌ ERROR EN GENERACIÓN ({self.tipo_generacion})")
        logger.error(f"  • Tipo: {error_type} | Código HTTP: {status_code}")
        logger.error(f"  • Mensaje: {message}")
        if tb_str:
            logger.error(f"  • Traceback:\n{tb_str}")
        logger.error(DIVIDER_MAIN)

    def save_trace_to_disk(
        self,
        status: str = "EXITOSO",
        error_detail: Optional[str] = None,
        output_dir: Optional[str] = None,
    ) -> Dict[str, str]:
        """
        Guarda la traza completa e íntegra en disco en formatos JSON y Markdown.
        Siempre se ejecuta, incluso ante excepciones.
        """
        now = datetime.now()
        self.trace_data["metadata"]["timestamp_fin"] = now.isoformat()
        total_time = round(time.time() - self.start_time, 3)
        self.trace_data["metadata"]["tiempo_total_segundos"] = total_time
        self.trace_data["metadata"]["estado_final"] = status

        if error_detail and not self.trace_data.get("error"):
            self.trace_data["error"] = {"message": error_detail}

        # Determinar directorio de destino (agrupado por fecha: YYYY-MM-DD)
        date_folder = now.strftime("%Y-%m-%d")
        base_dir = Path(output_dir or settings.LOGS_GENERATIONS_DIR)
        target_dir = base_dir / date_folder if not output_dir else base_dir

        try:
            target_dir.mkdir(parents=True, exist_ok=True)
        except Exception as e:
            # Fallback en directorio temporal local si falla la ruta configurada
            fallback_dir = Path(os.getcwd()) / "logs" / "generations" / date_folder
            fallback_dir.mkdir(parents=True, exist_ok=True)
            target_dir = fallback_dir
            logger.warning(f"No se pudo crear {base_dir}, usando fallback: {target_dir} ({e})")

        time_slug = now.strftime("%H%M%S")
        err_suffix = "_ERROR" if (status == "ERROR" or self.trace_data.get("error")) else ""
        prefix = f"{time_slug}_{self.tipo_generacion}_{self.request_id}{err_suffix}"
        json_path = target_dir / f"{prefix}.json"
        md_path = target_dir / f"{prefix}.md"

        # 1. Guardar JSON completo
        try:
            with open(json_path, "w", encoding="utf-8") as f:
                json.dump(self.trace_data, f, ensure_ascii=False, indent=2)
        except Exception as e_json:
            logger.error(f"Error al escribir traza JSON en {json_path}: {e_json}")

        # 2. Generar y guardar reporte en Markdown legible para humanos
        try:
            md_content = self._build_markdown_report(total_time, status)
            with open(md_path, "w", encoding="utf-8") as f:
                f.write(md_content)
        except Exception as e_md:
            logger.error(f"Error al escribir traza Markdown en {md_path}: {e_md}")

        logger.info(f"[SMARTEVAL TRACE] 📄 Traza guardada en: {md_path}")

        return {
            "json_path": str(json_path),
            "md_path": str(md_path),
        }

    def _build_markdown_report(self, total_time: float, status: str) -> str:
        """Construye un informe en Markdown estructurado, legible y completo."""
        meta = self.trace_data.get("metadata", {})
        steps = self.trace_data.get("steps", {})
        err = self.trace_data.get("error")

        status_emoji = "🟢 EXITOSO" if status == "EXITOSO" else "🔴 ERROR"

        lines = [
            f"# 📋 Bitácora de Generación IA: {self.tipo_generacion}",
            "",
            f"**Estado:** {status_emoji}  ",
            f"**Fecha y Hora:** {meta.get('timestamp_inicio')}  ",
            f"**Request ID:** `{self.request_id}`  ",
            f"**ID Evaluación:** `{self.eval_id}`  ",
            f"**Modelo Solicitado:** `{meta.get('modelo_solicitado') or 'N/A'}`  ",
            f"**Modelo Utilizado:** `{meta.get('modelo_utilizado') or 'N/A'}`  ",
            f"**Duración Total:** `{total_time} segundos`  ",
            "",
            "---",
            "",
        ]

        # Alerta de Error si aplica
        if err:
            lines.extend([
                "> [!CAUTION]",
                f"> **Error:** {err.get('error_type', 'Excepción')} - {err.get('message', 'Error desconocido')}",
                "",
            ])
            if err.get("traceback"):
                lines.extend([
                    "```text",
                    err.get("traceback", "").strip(),
                    "```",
                    "",
                ])

        # Paso 1: Solicitud
        p1 = steps.get("1_solicitud_recibida", {})
        lines.extend([
            "## 1. Solicitud y Requisitos del Docente",
            f"- **Tipo Generación:** `{self.tipo_generacion}`",
            f"- **Modelo Seleccionado:** `{p1.get('modelo')}`",
        ])
        if p1.get("tipo_evaluacion"):
            lines.append(f"- **Tipo Específico:** `{p1.get('tipo_evaluacion')}`")
        if p1.get("tipo_instrumento"):
            lines.append(f"- **Tipo Instrumento:** `{p1.get('tipo_instrumento')}`")
        if p1.get("num_preguntas"):
            lines.append(f"- **Preguntas Solicitadas:** `{p1.get('num_preguntas')}`")
        if p1.get("modalidad"):
            lines.append(f"- **Modalidad Preferida:** `{p1.get('modalidad')}`")

        lines.extend([
            "",
            "### Instrucciones Pedagógicas Recibidas (Prompt Libre)",
            "> " + (p1.get("instrucciones") or "*(Sin instrucciones específicas)*").replace("\n", "\n> "),
            "",
        ])

        ctx_add = p1.get("contexto_adicional", {})
        if ctx_add:
            lines.extend([
                "### Metadatos del Curso / Evaluación",
                "```json",
                json.dumps(ctx_add, ensure_ascii=False, indent=2),
                "```",
                "",
            ])

        lines.append("---")
        lines.append("")

        # Paso 2: Contexto RAG o Documento Base
        p2_rag = steps.get("2_recuperacion_rag")
        p2_base = steps.get("2_documento_base_resuelto")

        if p2_rag:
            chunks = p2_rag.get("chunks", [])
            query_docente = p2_rag.get("query", "")
            query_transformada = p2_rag.get("transformed_query", "")
            ret_mode = p2_rag.get("retrieval_mode", "HYBRID_RRF_SMALL_TO_BIG")

            lines.extend([
                "## 2. Contexto Documental Recuperado (RAG V2 Híbrido & Small-to-Big)",
                f"- **Consulta Docente (Prompt Original):** \"{query_docente}\"",
                f"- **Consulta Semántica Transformada (HyDE / Dominio):** \"{query_transformada}\"",
                f"- **Estrategia de Recuperación:** `{ret_mode}`",
                f"- **Dimensión Embedding:** `{p2_rag.get('embedding_dim')}d`",
                f"- **Candidatos Candidatos en BD:** `{p2_rag.get('candidatos_recuperados')}`",
                f"- **Secciones Finales Ensambladas:** `{len(chunks)}`",
                "",
            ])
            if p2_rag.get("no_context_fallback"):
                lines.extend([
                    "> [!WARNING]",
                    "> No se encontraron documentos de contexto indexados para esta evaluación. Se procedió con modo Zero-Shot.",
                    "",
                ])
            else:
                for idx, c in enumerate(chunks, 1):
                    doc_nombre = c.get("nombre_archivo", "Archivo")
                    score = round(c.get("similarity", 0.0), 4)
                    chunk_idx = c.get("chunk_idx", "?")
                    meta = c.get("metadata") or {}
                    page_num = meta.get("page_number")
                    sec_title = meta.get("section_title")
                    p_chars = meta.get("parent_char_count") or len(c.get("content", ""))

                    header_tags = [f"Similitud/RRF: {score}"]
                    if page_num:
                        header_tags.append(f"Pág. {page_num}")
                    if sec_title:
                        header_tags.append(f"Tema: {sec_title}")
                    header_tags.append(f"Small-to-Big Parent: {p_chars} chars")

                    lines.extend([
                        f"### Fuente #{idx}: {doc_nombre} (Chunk {chunk_idx}) — {' | '.join(header_tags)}",
                        "```markdown",
                        c.get("content", "").strip(),
                        "```",
                        "",
                    ])

        elif p2_base:
            lines.extend([
                "## 2. Documento de Evaluación Base (In-Context)",
                f"- **Documento:** `{p2_base.get('nombre_documento')}`",
                f"- **Fuente de Resolución:** `{p2_base.get('fuente_resolucion')}`",
                f"- **Longitud de Contenido:** `{p2_base.get('longitud_texto')} caracteres`",
                "",
                "### Preguntas y Contenido Extraído",
                "```markdown",
                (p2_base.get("resumen_preguntas") or p2_base.get("contenido_completo") or "*(Vacío)*").strip(),
                "```",
                "",
            ])

        lines.append("---")
        lines.append("")

        # Paso 3: Prompts Ensamblados
        p3 = steps.get("3_prompt_ensamblado", {})
        if p3:
            lines.extend([
                "## 3. Prompts Ensamblados para el Modelo",
                f"- **Esquema Pydantic:** `{p3.get('schema_name')}`",
                f"- **Longitud System Prompt:** `{p3.get('system_prompt_length')} caracteres`",
                f"- **Longitud User Prompt:** `{p3.get('user_prompt_length')} caracteres`",
                "",
                "### System Prompt Completo",
                "```text",
                p3.get("system_prompt", "*(No disponible)*").strip(),
                "```",
                "",
                "### User Prompt Completo",
                "```text",
                p3.get("user_prompt", "*(No disponible)*").strip(),
                "```",
                "",
                "---",
                "",
            ])

        # Paso 4: Invocación LLM
        p4 = steps.get("4_invocacion_llm", {})
        if p4:
            lines.extend([
                "## 4. Métricas de Ejecución LLM (OpenRouter)",
                f"- **Modelo Ejecutado:** `{p4.get('modelo')}`",
                f"- **Tiempo de Inferencia:** `{p4.get('latencia_segundos')} segundos`",
                f"- **Tokens de Prompt:** `{p4.get('prompt_tokens')}`",
                f"- **Tokens de Respuesta:** `{p4.get('completion_tokens')}`",
                f"- **Tokens Totales:** `{p4.get('total_tokens')}`",
                "",
                "---",
                "",
            ])

        # Paso 5: Respuesta Raw del LLM
        p5 = steps.get("5_respuesta_raw", {})
        if p5:
            lines.extend([
                "## 5. Respuesta Raw del Modelo (Sin Sanitizar)",
                f"- **Longitud:** `{p5.get('length')} caracteres`",
                "",
                "```json",
                p5.get("raw_text", "*(Vacía)*").strip(),
                "```",
                "",
                "---",
                "",
            ])

        # Paso 6: Validación y Autocorrección
        p6 = steps.get("6_validacion_pydantic", {})
        if p6:
            v_status = "✅ Válida" if p6.get("is_valid") else "❌ No superó validación"
            lines.extend([
                "## 6. Validación Pydantic y Sanitización",
                f"- **Resultado:** {v_status}",
                f"- **Total Bloques Reconocidos:** `{p6.get('num_bloques')}`",
                f"- **Tipos de Bloque:** `{', '.join(p6.get('tipos_bloque', []))}`",
                f"- **Reintentos de Sanitización:** `{p6.get('reintentos', 0)}`",
            ])
            if p6.get("puntaje_total"):
                lines.append(f"- **Puntaje Total Calculado:** `{p6.get('puntaje_total')}`")
            if p6.get("errores"):
                lines.extend([
                    "",
                    "### Errores Detectados Durante la Validación",
                    "```json",
                    json.dumps(p6.get("errores"), ensure_ascii=False, indent=2),
                    "```",
                ])
            lines.extend(["", "---", ""])

        return "\n".join(lines)

    def get_summary(self) -> Dict[str, Any]:
        """Retorna un diccionario serializable con toda la traza de la petición."""
        total_time = round(time.time() - self.start_time, 3)
        return {
            "request_id": self.request_id,
            "eval_id": self.eval_id,
            "tipo_generacion": self.tipo_generacion,
            "tiempo_total_segundos": total_time,
            "steps": self.trace_data["steps"],
            "event_count": len(self.events),
            "metadata": self.trace_data.get("metadata", {}),
        }
