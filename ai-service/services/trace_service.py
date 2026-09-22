import logging
import time
from typing import Any, Dict, List, Optional, Union

logger = logging.getLogger("smarteval.trace")
logger.setLevel(logging.INFO)

DIVIDER_MAIN = "=" * 80
DIVIDER_SUB = "-" * 80


class GenerationTracer:
    """
    Servicio de trazabilidad y observabilidad paso a paso para el ciclo de vida
    de generación inteligente de evaluaciones e instrumentos.
    Emite bitácoras visuales formateadas a consola y genera resúmenes para la API.
    """

    def __init__(self, eval_id: str, tipo_generacion: str, request_id: Optional[str] = None):
        self.eval_id = eval_id
        self.tipo_generacion = tipo_generacion
        self.request_id = request_id or f"req_{int(time.time() * 1000)}"
        self.start_time = time.time()
        self.events: List[Dict[str, Any]] = []
        self.trace_data: Dict[str, Any] = {
            "request_id": self.request_id,
            "eval_id": self.eval_id,
            "tipo_generacion": self.tipo_generacion,
            "steps": {},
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
        """Paso 1: Solicitud recibida y parámetros iniciales."""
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
        logger.info(f"  • Modelo Target: {modelo}")
        if self.tipo_generacion == "EVALUACION":
            logger.info(f"  • Preguntas: {num_preguntas} | Modalidad: {modalidad or 'MIXTA'}")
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
    ) -> None:
        """Paso 2: Búsqueda vectorial y selección MMR."""
        payload = {
            "query": query,
            "embedding_dim": embedding_dim,
            "candidatos_recuperados": raw_candidates_count,
            "seleccionados_mmr": len(selected_chunks),
            "lambda_mmr": lambda_param,
            "no_context_fallback": no_context_fallback,
            "chunks": selected_chunks,
        }
        self._record_event("2_recuperacion_rag", payload)

        logger.info(f"[SMARTEVAL TRACE] PASO 2: RECUPERACIÓN VECTORIAL RAG & DIVERSIFICACIÓN MMR")
        if no_context_fallback:
            logger.info("  ⚠️ No se encontraron documentos indexados en el contexto de la evaluación.")
            logger.info("  • Modo Inferencia: Zero-Shot pedagógico basado en la instrucción del docente.")
        else:
            logger.info(f"  • Vector Query generado: {embedding_dim} dimensiones.")
            logger.info(f"  • Chunks candidatos en pgvector (RPC match_documents): {raw_candidates_count}")
            logger.info(f"  • Chunks seleccionados por MMR (λ={lambda_param}): {len(selected_chunks)}")
            for idx, c in enumerate(selected_chunks, 1):
                doc_name = c.get("nombre_archivo", "archivo")
                chunk_idx = c.get("chunk_idx", "?")
                score = round(c.get("similarity", 0.0), 3)
                preview = c.get("content", "").replace("\n", " ")[:90]
                logger.info(f"    [{idx}] Score: {score} | {doc_name} (Chunk {chunk_idx}): \"{preview}...\"")
        logger.info(DIVIDER_SUB)

    def log_prompt_assembled(
        self,
        system_prompt: str,
        user_prompt: str,
        schema_name: str,
    ) -> None:
        """Paso 3: Ensamblado del prompt y especificación de esquema."""
        payload = {
            "schema_name": schema_name,
            "system_prompt_length": len(system_prompt),
            "user_prompt_length": len(user_prompt),
            "system_prompt_preview": system_prompt[:300],
            "user_prompt_preview": user_prompt[:300],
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
        """Paso 5: Contenido en bruto retornado por el LLM."""
        clean_preview = raw_text.replace("\n", " ")[:200]
        payload = {
            "length": len(raw_text),
            "preview": clean_preview,
            "raw_text": raw_text,
        }
        self._record_event("5_respuesta_raw", payload)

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
    ) -> None:
        """Paso 6: Validación Pydantic y sanitización."""
        payload = {
            "is_valid": is_valid,
            "num_bloques": num_blocks,
            "tipos_bloque": block_types,
            "reintentos": reintentos,
            "errores": errors or [],
            "puntaje_total": str(puntaje_total) if puntaje_total is not None else None,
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
        }
