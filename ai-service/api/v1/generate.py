import asyncio
import json
import logging
import uuid
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from schemas.template_schemas import DocumentoPlantillaJSON, get_dynamic_json_schema
from services.config_service import config_service
from services.document_resolver import document_resolver
from services.generation_service import generation_service
from services.generation_tracker import generation_tracker
from services.prompt_service import prompt_service
from services.retrieval_service import retrieval_service
from services.template_persistence_service import template_persistence_service
from services.trace_service import GenerationTracer

logger = logging.getLogger(__name__)

router = APIRouter()


# =========================================================================
# MODELOS DE ENTRADA Y RESPUESTA
# =========================================================================
class GenerateEvaluationRequest(BaseModel):
    ref_evaluacion: UUID = Field(..., description="UUID de la evaluación académica en tabla_evaluacion")
    instrucciones: str = Field(default="", description="Requisitos o temas específicos solicitados por el docente mediante prompt libre")
    tipo_evaluacion: Literal["PRUEBA", "LABORATORIO", "TAREA", "PROYECTO"] = Field(
        default="PRUEBA", description="Tipo de evaluación académica a generar"
    )
    num_preguntas: int | None = Field(
        default=None, ge=1, le=15, description="Cantidad sugerida de preguntas (opcional, el LLM puede deducirlo del prompt)"
    )
    modalidad_preferida: Literal["MIXTA", "DESARROLLO", "SELECCION_MULTIPLE", "SUB_INCISOS"] | None = Field(
        default=None, description="Modalidad de preguntas sugerida (opcional)"
    )
    modelo_override: str | None = Field(
        default=None, description="Modelo OpenRouter específico (ej: deepseek/deepseek-v4-flash:free)"
    )
    contexto_adicional: dict[str, Any] | None = Field(
        default_factory=dict, description="Metadatos institucionales (asignatura, docente, código, etc.)"
    )
    job_id: str | None = Field(
        default=None, description="Identificador único del trabajo generado por el frontend para tracking"
    )
    ref_gestor: UUID | None = Field(
        default=None, description="UUID del docente autenticado que solicita la generación"
    )
    nombre_docente: str | None = Field(
        default=None, description="Nombre completo del docente para membrete institucional"
    )
    archivos_ids: list[UUID] | None = Field(
        default=None, description="Lista opcional de UUIDs de archivos seleccionados como contexto para RAG"
    )
    titulo_documento: str | None = Field(
        default=None, description="Título del documento generado asignado por el frontend con numeración incremental"
    )


class GenerateInstrumentRequest(BaseModel):
    ref_evaluacion: UUID = Field(..., description="UUID de la evaluación asociada")
    tipo_instrumento: Literal["RUBRICA", "PAUTA_COTEJO", "SOLUCIONARIO"] = Field(
        default="RUBRICA", description="Tipo de instrumento a generar"
    )
    prueba_json: dict[str, Any] = Field(
        ..., description="Estructura JSON completa o bloques de la prueba sobre la cual se genera el instrumento"
    )
    ref_archivo_base: UUID | None = Field(
        default=None, description="UUID del archivo de evaluación base si proviene de un archivo subido (PDF, Word)"
    )
    instrucciones: str | None = Field(
        default="", description="Instrucciones o requerimientos específicos del docente para el instrumento"
    )
    cantidad_columnas: int | None = Field(
        default=None, ge=3, le=7, description="Cantidad deseada de niveles/columnas para rúbricas (3 a 7)"
    )
    modelo_override: str | None = Field(
        default=None, description="Modelo OpenRouter específico a utilizar"
    )
    contexto_adicional: dict[str, Any] | None = Field(
        default_factory=dict, description="Metadatos complementarios"
    )
    job_id: str | None = Field(
        default=None, description="Identificador único del trabajo generado por el frontend para tracking"
    )
    ref_gestor: UUID | None = Field(
        default=None, description="UUID del docente autenticado que solicita la generación"
    )
    nombre_docente: str | None = Field(
        default=None, description="Nombre completo del docente para membrete institucional"
    )
    titulo_documento: str | None = Field(
        default=None, description="Título del instrumento generado asignado por el frontend con numeración incremental"
    )
    archivos_ids: list[UUID] | None = Field(
        default=None,
        description="Lista opcional de UUIDs de archivos de apoyo docente para recuperación RAG",
    )


class GenerateQueuedResponse(BaseModel):
    success: bool = True
    job_id: str
    status: str = "INICIADO"
    message: str
    ref_evaluacion: str | None = None


class CancelGenerationResponse(BaseModel):
    success: bool = True
    job_id: str
    status: str = "CANCELADO"
    message: str


class GenerateResponse(BaseModel):
    success: bool = True
    data: DocumentoPlantillaJSON
    modelo_utilizado: str
    latencia_segundos: float
    tokens: dict[str, int]
    chunks_utilizados: list[dict[str, Any]] = Field(default_factory=list)
    traza: dict[str, Any] = Field(default_factory=dict, description="Registro cronológico paso a paso de la petición")
    archivo_id: str | None = Field(default=None, description="ID del archivo generado y persistido en tabla_archivo")
    nombre_archivo: str | None = Field(default=None, description="Nombre final del archivo persistido")


# =========================================================================
# FUNCIONES ASÍNCRONAS EN SEGUNDO PLANO (PIPELINES)
# =========================================================================
async def _run_inference_heartbeat(
    job_id: str,
    tipo: Literal["EVALUACION", "INSTRUMENTO"] = "EVALUACION",
    interval_seconds: float = 8.0,
) -> None:
    """
    Emite pulsos periódicos ('pulse') cada `interval_seconds` durante la inferencia LLM,
    incrementando progresivamente el porcentaje de 50% a 75% y rotando mensajes pedagógicos.
    """
    evaluation_messages = [
        "IA redactando preguntas y consignas de evaluación...",
        "Estructurando criterios y pautas de corrección...",
        "Afinando nivel de dificultad y requerimientos pedagógicos...",
        "Consolidando especificaciones técnicas y taxonomía...",
    ]
    instrument_messages = [
        "IA analizando criterios de desempeño e indicadores...",
        "Estructurando escalas de calificación y descriptores de nivel...",
        "Alineando ponderaciones con objetivos de aprendizaje...",
        "Consolidando matriz y pautas de evaluación...",
    ]

    messages = evaluation_messages if tipo == "EVALUACION" else instrument_messages
    percentages = [56, 62, 68, 74]

    tick = 0
    start_time = asyncio.get_running_loop().time()

    try:
        while True:
            await asyncio.sleep(interval_seconds)
            elapsed_seconds = int(asyncio.get_running_loop().time() - start_time)
            msg_idx = min(tick, len(messages) - 1)
            pct = percentages[min(tick, len(percentages) - 1)]
            descripcion = messages[msg_idx]

            generation_tracker.emit_pulse(
                job_id=job_id,
                descripcion=descripcion,
                porcentaje=pct,
                tiempo_transcurrido=elapsed_seconds,
            )
            tick += 1
    except asyncio.CancelledError:
        pass


async def run_evaluation_pipeline(payload: GenerateEvaluationRequest, job_id: str) -> None:
    eval_id_str = str(payload.ref_evaluacion)
    modelo = payload.modelo_override or config_service.get_default_llm_model()

    tracer = GenerationTracer(eval_id=eval_id_str, tipo_generacion="EVALUACION")
    tracer.log_request_received(
        instrucciones=payload.instrucciones,
        modelo=modelo,
        tipo_evaluacion=payload.tipo_evaluacion,
        num_preguntas=payload.num_preguntas,
        modalidad=payload.modalidad_preferida,
        contexto_adicional=payload.contexto_adicional,
    )

    try:
        # Paso 1 (15%): Recuperación bibliográfica y RAG
        generation_tracker.emit_step(
            job_id, 1, 5, "Recuperando bibliografía y contexto con RAG...", 15
        )
        archivos_filter_str = (
            [str(fid) for fid in payload.archivos_ids] if payload.archivos_ids is not None else None
        )
        top_k_chunks = min(payload.num_preguntas + 2, 7) if payload.num_preguntas else 5
        chunks = await retrieval_service.retrieve_context(
            ref_evaluacion=eval_id_str,
            query=payload.instrucciones or f"Evaluación de {payload.tipo_evaluacion}",
            top_k=top_k_chunks,
            tracer=tracer,
            contexto_adicional=payload.contexto_adicional,
            tipo_evaluacion=payload.tipo_evaluacion,
            archivos_ids=archivos_filter_str,
        )

        # Paso 2 (30%): Estructuración pedagógica y ensamblado de prompts
        generation_tracker.emit_step(
            job_id, 2, 5, "Estructurando directrices pedagógicas y ensamblando prompts...", 30
        )
        dynamic_schema = get_dynamic_json_schema("PRUEBA")
        system_prompt, user_prompt = prompt_service.build_evaluation_prompt(
            instrucciones=payload.instrucciones,
            chunks=chunks,
            tipo_evaluacion=payload.tipo_evaluacion,
            num_preguntas=payload.num_preguntas,
            modalidad_preferida=payload.modalidad_preferida,
            contexto_adicional=payload.contexto_adicional,
            dynamic_schema=dynamic_schema,
        )
        tracer.log_prompt_assembled(system_prompt, user_prompt, f"Documento{payload.tipo_evaluacion}JSON")

        # Paso 3 (50%): Redactando preguntas con Modelo IA y pulsos activos de inferencia
        generation_tracker.emit_step(
            job_id, 3, 5, "Redactando preguntas y rúbricas con Modelo IA...", 50
        )
        heartbeat_task = asyncio.create_task(
            _run_inference_heartbeat(job_id=job_id, tipo="EVALUACION", interval_seconds=8.0)
        )
        try:
            doc, metrics = await generation_service.generate_template(
                tipo_plantilla="PRUEBA",
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                modelo_override=payload.modelo_override,
                tracer=tracer,
                contexto_adicional={
                    **(payload.contexto_adicional or {}),
                    "tipo_evaluacion": payload.tipo_evaluacion,
                },
                nombre_docente=payload.nombre_docente,
                titulo_documento=payload.titulo_documento,
            )
        finally:
            heartbeat_task.cancel()
            try:
                await heartbeat_task
            except asyncio.CancelledError:
                pass

        # Paso 4 (85%): Validación de estructura institucional (Pydantic)
        generation_tracker.emit_step(
            job_id, 4, 5, "Validando estructura de bloques institucional (Pydantic)...", 85
        )

        # Paso 5 (95%): Compilación de PDF oficial y persistencia en repositorio
        generation_tracker.emit_step(
            job_id, 5, 5, "Compilando PDF oficial y guardando en repositorio...", 95
        )
        persisted_file = template_persistence_service.persist_generated_template(
            eval_id=eval_id_str,
            doc=doc,
            tipo_documento="DOCUMENTO",
            ref_gestor=str(payload.ref_gestor) if payload.ref_gestor else None,
            nombre_docente=payload.nombre_docente,
        )

        tracer.save_trace_to_disk(status="EXITOSO")

        extra_data = {
            "latencia_segundos": metrics.get("latencia_segundos", 0.0),
            "tokens": metrics.get("tokens", {}),
            "modelo_utilizado": metrics.get("modelo_utilizado", modelo),
            "data": doc.model_dump() if hasattr(doc, "model_dump") else doc,
            "chunks_utilizados": chunks,
            "traza": tracer.get_summary(),
        }
        generation_tracker.complete_job(
            job_id=job_id,
            archivo_id=persisted_file["id"],
            nombre_archivo=persisted_file["nombre"],
            extra=extra_data,
        )

    except asyncio.CancelledError:
        logger.info(f"[Pipeline] Generación de evaluación cancelada por el usuario (job_id={job_id}).")
        generation_tracker.cancel_job(job_id)
        tracer.save_trace_to_disk(status="CANCELADO")
        raise
    except Exception as e:
        logger.error(f"[Pipeline] Error en generación de evaluación (job_id={job_id}): {e}", exc_info=True)
        generation_tracker.fail_job(job_id, str(e))
        tracer.log_error(type(e).__name__, str(e), status_code=500, exc=e)
        tracer.save_trace_to_disk(status="ERROR", error_detail=str(e))
        if payload.ref_gestor and eval_id_str:
            try:
                doc_name = payload.titulo_documento or f"Evaluación {payload.tipo_evaluacion}"
                template_persistence_service.notify_generation_error(
                    eval_id=eval_id_str,
                    ref_gestor=str(payload.ref_gestor),
                    doc_name=doc_name,
                    error_msg=str(e),
                )
            except Exception as notif_err:
                logger.error(f"[Pipeline] Error al emitir notificación de error de evaluación: {notif_err}")


async def run_instrument_pipeline(payload: GenerateInstrumentRequest, job_id: str) -> None:
    eval_id_str = str(payload.ref_evaluacion)
    modelo = payload.modelo_override or config_service.get_default_llm_model()

    tracer = GenerationTracer(eval_id=eval_id_str, tipo_generacion="INSTRUMENTO")
    tracer.log_request_received(
        instrucciones=payload.instrucciones or f"Generar {payload.tipo_instrumento} para evaluación",
        modelo=modelo,
        tipo_instrumento=payload.tipo_instrumento,
        contexto_adicional=payload.contexto_adicional,
    )

    try:
        # Paso 1 (15%): Resolución del documento base
        generation_tracker.emit_step(
            job_id, 1, 5, "Resolviendo y analizando documento base...", 15
        )
        ref_archivo_base_str = str(payload.ref_archivo_base) if payload.ref_archivo_base else None
        base_doc_info = await document_resolver.resolve_base_document(
            ref_evaluacion=eval_id_str,
            prueba_json=payload.prueba_json,
            ref_archivo_base=ref_archivo_base_str,
        )
        tracer.log_base_document(
            nombre=base_doc_info["nombre_documento"],
            fuente=base_doc_info["fuente"],
            archivo_id=ref_archivo_base_str,
            contenido_texto=base_doc_info["contenido_texto"],
            resumen_preguntas=base_doc_info["resumen_preguntas"],
        )

        support_chunks: list[dict[str, Any]] | None = None
        if payload.archivos_ids:
            generation_tracker.emit_step(
                job_id, 2, 5, "Recuperando bibliografía y contexto docente con RAG...", 25
            )
            archivos_filter_str = [str(fid) for fid in payload.archivos_ids]
            rag_query = (
                f"{payload.instrucciones or ''} {base_doc_info.get('resumen_preguntas', '')}".strip()[:500]
                or "Solucionario de evaluación"
            )
            support_chunks = await retrieval_service.retrieve_context(
                ref_evaluacion=eval_id_str,
                query=rag_query,
                top_k=6,
                tracer=tracer,
                contexto_adicional=payload.contexto_adicional,
                archivos_ids=archivos_filter_str,
            )

        # Paso 2 (30%): Generación dinámica del esquema y prompt In-Context
        generation_tracker.emit_step(
            job_id, 2, 5, f"Estructurando directrices y construyendo prompt para {payload.tipo_instrumento}...", 30
        )
        dynamic_schema = get_dynamic_json_schema(payload.tipo_instrumento)
        inst_contexto = dict(payload.contexto_adicional or {})
        if payload.cantidad_columnas:
            inst_contexto["cantidad_columnas"] = payload.cantidad_columnas

        system_prompt, user_prompt = prompt_service.build_instrument_prompt(
            tipo_instrumento=payload.tipo_instrumento,
            prueba_json=payload.prueba_json,
            instrucciones=payload.instrucciones or "",
            contexto_adicional=inst_contexto,
            dynamic_schema=dynamic_schema,
            resumen_preguntas=base_doc_info["resumen_preguntas"],
            support_chunks=support_chunks,
        )
        schema_name = "DocumentoRubricaJSON" if payload.tipo_instrumento == "RUBRICA" else ("DocumentoSolucionarioJSON" if payload.tipo_instrumento == "SOLUCIONARIO" else "DocumentoPautaCotejoJSON")
        tracer.log_prompt_assembled(system_prompt, user_prompt, schema_name)

        # Paso 3 (50%): Redactando matriz y criterios con Modelo IA y pulsos activos
        generation_tracker.emit_step(
            job_id, 3, 5, f"Redactando matriz y criterios de {payload.tipo_instrumento} con Modelo IA...", 50
        )
        heartbeat_task = asyncio.create_task(
            _run_inference_heartbeat(job_id=job_id, tipo="INSTRUMENTO", interval_seconds=8.0)
        )
        try:
            doc, metrics = await generation_service.generate_template(
                tipo_plantilla=payload.tipo_instrumento,
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                modelo_override=payload.modelo_override,
                tracer=tracer,
                contexto_adicional=payload.contexto_adicional,
                nombre_docente=payload.nombre_docente,
                titulo_documento=payload.titulo_documento,
            )
        finally:
            heartbeat_task.cancel()
            try:
                await heartbeat_task
            except asyncio.CancelledError:
                pass

        # Paso 4 (85%): Validación de estructura institucional (Pydantic)
        generation_tracker.emit_step(
            job_id, 4, 5, "Validando estructura de bloques institucional (Pydantic)...", 85
        )

        # Paso 5 (95%): Compilación de PDF oficial y persistencia en repositorio
        generation_tracker.emit_step(
            job_id, 5, 5, "Compilando PDF oficial y guardando en repositorio...", 95
        )
        persisted_file = template_persistence_service.persist_generated_template(
            eval_id=eval_id_str,
            doc=doc,
            tipo_documento="INSTRUMENTO",
            ref_gestor=str(payload.ref_gestor) if payload.ref_gestor else None,
            nombre_docente=payload.nombre_docente,
        )

        tracer.save_trace_to_disk(status="EXITOSO")

        extra_data = {
            "latencia_segundos": metrics.get("latencia_segundos", 0.0),
            "tokens": metrics.get("tokens", {}),
            "modelo_utilizado": metrics.get("modelo_utilizado", modelo),
            "data": doc.model_dump() if hasattr(doc, "model_dump") else doc,
            "traza": tracer.get_summary(),
        }
        generation_tracker.complete_job(
            job_id=job_id,
            archivo_id=persisted_file["id"],
            nombre_archivo=persisted_file["nombre"],
            extra=extra_data,
        )

    except asyncio.CancelledError:
        logger.info(f"[Pipeline] Generación de instrumento cancelada por el usuario (job_id={job_id}).")
        generation_tracker.cancel_job(job_id)
        tracer.save_trace_to_disk(status="CANCELADO")
        raise
    except Exception as e:
        logger.error(f"[Pipeline] Error en generación de instrumento (job_id={job_id}): {e}", exc_info=True)
        generation_tracker.fail_job(job_id, str(e))
        tracer.log_error(type(e).__name__, str(e), status_code=500, exc=e)
        tracer.save_trace_to_disk(status="ERROR", error_detail=str(e))
        if payload.ref_gestor and eval_id_str:
            try:
                doc_name = payload.titulo_documento or f"Instrumento {payload.tipo_instrumento}"
                template_persistence_service.notify_generation_error(
                    eval_id=eval_id_str,
                    ref_gestor=str(payload.ref_gestor),
                    doc_name=doc_name,
                    error_msg=str(e),
                )
            except Exception as notif_err:
                logger.error(f"[Pipeline] Error al emitir notificación de error de instrumento: {notif_err}")


# =========================================================================
# GENERADOR SERVER-SENT EVENTS (SSE)
# Relleno de comentario SSE (>2KB) para forzar el vaciado inmediato en Cloudflare Tunnel y proxies WAN
SSE_PADDING = ":" + (" " * 2048) + "\n"


async def sse_generator(job_id: str):
    """
    Genera un flujo de eventos text/event-stream a partir de la cola de suscripción.
    Incluye un comentario de relleno (SSE comment padding >2KB) en cada emisión para obligar
    a Cloudflare Tunnel y proxies intermedios a vaciar su buffer inmediatamente hacia el navegador,
    evitando la retención de eventos pequeños (<1KB).
    """
    queue = generation_tracker.subscribe(job_id)
    try:
        while True:
            try:
                item = await asyncio.wait_for(queue.get(), timeout=15.0)
                if item is None:
                    # Marcador especial de finalización de stream
                    break
                event_type, data = item
                yield f"{SSE_PADDING}event: {event_type}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"
            except TimeoutError:
                # Comentario SSE Keep-Alive con padding para Cloudflare Tunnel / proxies reversos
                yield f"{SSE_PADDING}: ping\n\n"
    except asyncio.CancelledError:
        logger.info(f"[SSE] Conexión cliente cancelada para job '{job_id}'.")
        raise
    finally:
        generation_tracker.unsubscribe(job_id, queue)


# =========================================================================
# ENDPOINTS GENERATIVOS ASÍNCRONOS
# =========================================================================
@router.post(
    "/evaluation",
    response_model=GenerateQueuedResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Generar evaluación completa asíncrona con RAG y SSE (HU09)",
    description=(
        "Encola la generación de evaluación en segundo plano mediante asyncio.create_task y devuelve "
        "inmediatamente un job_id con código 202 Accepted. "
        "El cliente puede suscribirse al progreso en tiempo real mediante GET /api/v1/generate/events/{job_id}."
    ),
)
async def generate_evaluation_endpoint(
    payload: GenerateEvaluationRequest,
) -> GenerateQueuedResponse:
    eval_id_str = str(payload.ref_evaluacion)
    job_id = payload.job_id or f"gen_{uuid.uuid4().hex[:8]}"

    generation_tracker.register_job(job_id, eval_id_str, "EVALUACION")
    task = asyncio.create_task(run_evaluation_pipeline(payload, job_id))
    generation_tracker.register_task(job_id, task)

    return GenerateQueuedResponse(
        success=True,
        job_id=job_id,
        status="INICIADO",
        message="Generación de evaluación iniciada en segundo plano.",
        ref_evaluacion=eval_id_str,
    )


@router.post(
    "/instrument",
    response_model=GenerateQueuedResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Generar instrumento de evaluación In-Context asíncrono con SSE (HU10)",
    description=(
        "Encola la generación del instrumento en segundo plano mediante asyncio.create_task y devuelve "
        "inmediatamente un job_id con código 202 Accepted. "
        "El cliente puede suscribirse al progreso en tiempo real mediante GET /api/v1/generate/events/{job_id}."
    ),
)
async def generate_instrument_endpoint(
    payload: GenerateInstrumentRequest,
) -> GenerateQueuedResponse:
    eval_id_str = str(payload.ref_evaluacion)
    job_id = payload.job_id or f"gen_{uuid.uuid4().hex[:8]}"

    generation_tracker.register_job(job_id, eval_id_str, "INSTRUMENTO")
    task = asyncio.create_task(run_instrument_pipeline(payload, job_id))
    generation_tracker.register_task(job_id, task)

    return GenerateQueuedResponse(
        success=True,
        job_id=job_id,
        status="INICIADO",
        message=f"Generación de {payload.tipo_instrumento} iniciada en segundo plano.",
        ref_evaluacion=eval_id_str,
    )


@router.post(
    "/cancel/{job_id}",
    response_model=CancelGenerationResponse,
    summary="Cancelar un trabajo de generación en segundo plano",
    description="Aborta la corrutina en ejecución, cancela llamadas a LLM y marca el trabajo como CANCELADO.",
)
async def cancel_generation_endpoint(job_id: str):
    job = generation_tracker.get_job(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No se encontró registro del trabajo '{job_id}' en memoria activa.",
        )

    current_status = job.get("status")
    if current_status in ("COMPLETADO", "ERROR", "CANCELADO"):
        return CancelGenerationResponse(
            success=True,
            job_id=job_id,
            status=current_status,
            message=f"El trabajo '{job_id}' ya se encontraba finalizado con estado '{current_status}'.",
        )

    canceled = generation_tracker.cancel_job(job_id)
    return CancelGenerationResponse(
        success=canceled,
        job_id=job_id,
        status="CANCELADO",
        message="Generación cancelada exitosamente por el usuario.",
    )


@router.get(
    "/events/{job_id}",
    summary="Flujo Server-Sent Events de progreso en tiempo real",
    description=(
        "Emite eventos de progreso en tiempo real ('connected', 'step', 'completed', 'error') "
        "y comentarios periódicos Keep-Alive (: ping) cada 15 segundos para evitar timeouts en Cloudflare Tunnel."
    ),
)
async def generation_events_stream(job_id: str):
    return StreamingResponse(
        sse_generator(job_id),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get(
    "/status/{job_id}",
    summary="Consultar estado de un trabajo de generación en segundo plano",
    description="Permite al cliente reconectarse o chequear el estado si recargó o abandonó la página.",
)
async def get_generation_status(job_id: str):
    job = generation_tracker.get_job(job_id)
    if job:
        return job

    return {
        "job_id": job_id,
        "status": "NOT_FOUND",
        "message": f"No se encontró registro del trabajo '{job_id}' en memoria activa.",
    }
