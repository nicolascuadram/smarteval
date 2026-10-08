import logging
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from schemas.template_schemas import DocumentoPlantillaJSON, get_dynamic_json_schema
from services.config_service import config_service
from services.document_resolver import document_resolver
from services.generation_service import generation_service
from services.prompt_service import prompt_service
from services.retrieval_service import retrieval_service
from services.trace_service import GenerationTracer
from services.template_persistence_service import template_persistence_service
from services.generation_tracker import generation_tracker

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
    num_preguntas: Optional[int] = Field(
        default=None, ge=1, le=15, description="Cantidad sugerida de preguntas (opcional, el LLM puede deducirlo del prompt)"
    )
    modalidad_preferida: Optional[Literal["MIXTA", "DESARROLLO", "SELECCION_MULTIPLE", "SUB_INCISOS"]] = Field(
        default=None, description="Modalidad de preguntas sugerida (opcional)"
    )
    modelo_override: Optional[str] = Field(
        default=None, description="Modelo OpenRouter específico (ej: deepseek/deepseek-v4-flash:free)"
    )
    contexto_adicional: Optional[Dict[str, Any]] = Field(
        default_factory=dict, description="Metadatos institucionales (asignatura, docente, código, etc.)"
    )
    job_id: Optional[str] = Field(
        default=None, description="Identificador único del trabajo generado por el frontend para tracking"
    )
    ref_gestor: Optional[UUID] = Field(
        default=None, description="UUID del docente autenticado que solicita la generación"
    )
    nombre_docente: Optional[str] = Field(
        default=None, description="Nombre completo del docente para membrete institucional"
    )
    archivos_ids: Optional[List[UUID]] = Field(
        default=None, description="Lista opcional de UUIDs de archivos seleccionados como contexto para RAG"
    )
    titulo_documento: Optional[str] = Field(
        default=None, description="Título del documento generado asignado por el frontend con numeración incremental"
    )


class GenerateInstrumentRequest(BaseModel):
    ref_evaluacion: UUID = Field(..., description="UUID de la evaluación asociada")
    tipo_instrumento: Literal["RUBRICA", "PAUTA_COTEJO"] = Field(
        default="RUBRICA", description="Tipo de instrumento a generar"
    )
    prueba_json: Dict[str, Any] = Field(
        ..., description="Estructura JSON completa o bloques de la prueba sobre la cual se genera el instrumento"
    )
    ref_archivo_base: Optional[UUID] = Field(
        default=None, description="UUID del archivo de evaluación base si proviene de un archivo subido (PDF, Word)"
    )
    instrucciones: Optional[str] = Field(
        default="", description="Instrucciones o requerimientos específicos del docente para el instrumento"
    )
    modelo_override: Optional[str] = Field(
        default=None, description="Modelo OpenRouter específico a utilizar"
    )
    contexto_adicional: Optional[Dict[str, Any]] = Field(
        default_factory=dict, description="Metadatos complementarios"
    )
    job_id: Optional[str] = Field(
        default=None, description="Identificador único del trabajo generado por el frontend para tracking"
    )
    ref_gestor: Optional[UUID] = Field(
        default=None, description="UUID del docente autenticado que solicita la generación"
    )
    nombre_docente: Optional[str] = Field(
        default=None, description="Nombre completo del docente para membrete institucional"
    )
    titulo_documento: Optional[str] = Field(
        default=None, description="Título del instrumento generado asignado por el frontend con numeración incremental"
    )


class GenerateResponse(BaseModel):
    success: bool = True
    data: DocumentoPlantillaJSON
    modelo_utilizado: str
    latencia_segundos: float
    tokens: Dict[str, int]
    chunks_utilizados: List[Dict[str, Any]] = Field(default_factory=list)
    traza: Dict[str, Any] = Field(default_factory=dict, description="Registro cronológico paso a paso de la petición")
    archivo_id: Optional[str] = Field(default=None, description="ID del archivo generado y persistido en tabla_archivo")
    nombre_archivo: Optional[str] = Field(default=None, description="Nombre final del archivo persistido")


# =========================================================================
# ENDPOINTS GENERATIVOS
# =========================================================================
@router.post(
    "/evaluation",
    response_model=GenerateResponse,
    status_code=status.HTTP_200_OK,
    summary="Generar evaluación completa con RAG (HU09)",
    description=(
        "Recupera los chunks más relevantes de los documentos de contexto indexados para la evaluación, "
        "aplica el algoritmo MMR para garantizar diversidad temática, ensambla el prompt pedagógico y "
        "genera un examen o proyecto estructurado en formato DocumentoPlantillaJSON."
    ),
)
async def generate_evaluation_endpoint(payload: GenerateEvaluationRequest) -> GenerateResponse:
    eval_id_str = str(payload.ref_evaluacion)
    modelo = payload.modelo_override or config_service.get_default_llm_model()

    if payload.job_id:
        generation_tracker.register_job(payload.job_id, eval_id_str, "EVALUACION")

    tracer = GenerationTracer(eval_id=eval_id_str, tipo_generacion="EVALUACION")

    # Paso 1: Log de solicitud
    tracer.log_request_received(
        instrucciones=payload.instrucciones,
        modelo=modelo,
        tipo_evaluacion=payload.tipo_evaluacion,
        num_preguntas=payload.num_preguntas,
        modalidad=payload.modalidad_preferida,
        contexto_adicional=payload.contexto_adicional,
    )

    try:
        # Paso 2: Recuperación RAG y MMR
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

        # Paso 3: Generación dinámica del esquema y ensamblado del prompt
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

        # Paso 4, 5 y 6: Invocación LLM, Raw log y Validación Pydantic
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

        # Paso 7: Persistencia garantizada en base de datos y Storage desde el servidor
        persisted_file = template_persistence_service.persist_generated_template(
            eval_id=eval_id_str,
            doc=doc,
            tipo_documento="DOCUMENTO",
            ref_gestor=str(payload.ref_gestor) if payload.ref_gestor else None,
            nombre_docente=payload.nombre_docente,
        )

        # Guardar traza íntegra exitosa en disco (JSON y Markdown)
        tracer.save_trace_to_disk(status="EXITOSO")

        if payload.job_id:
            generation_tracker.complete_job(
                job_id=payload.job_id,
                archivo_id=persisted_file["id"],
                nombre_archivo=persisted_file["nombre"],
            )

        return GenerateResponse(
            success=True,
            data=doc,
            modelo_utilizado=metrics["modelo_utilizado"],
            latencia_segundos=metrics["latencia_segundos"],
            tokens=metrics["tokens"],
            chunks_utilizados=chunks,
            traza=tracer.get_summary(),
            archivo_id=persisted_file["id"],
            nombre_archivo=persisted_file["nombre"],
        )

    except Exception as e:
        logger.error(f"Error en generación de evaluación: {e}", exc_info=True)
        if payload.job_id:
            generation_tracker.fail_job(payload.job_id, str(e))
        tracer.log_error(type(e).__name__, str(e), status_code=500, exc=e)
        tracer.save_trace_to_disk(status="ERROR", error_detail=str(e))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Fallo en motor generativo de evaluación: {str(e)}",
        )


@router.post(
    "/instrument",
    response_model=GenerateResponse,
    status_code=status.HTTP_200_OK,
    summary="Generar instrumento de evaluación In-Context (HU10)",
    description=(
        "Analiza las preguntas y contenido de una prueba ya existente (plantilla o archivo subido) y genera directamente una "
        "Rúbrica analítica (con 5 niveles graduados y ponderación al 100%) o una Lista de Cotejo "
        "sin latencia ni costo de vectorización RAG."
    ),
)
async def generate_instrument_endpoint(payload: GenerateInstrumentRequest) -> GenerateResponse:
    eval_id_str = str(payload.ref_evaluacion)
    modelo = payload.modelo_override or config_service.get_default_llm_model()

    if payload.job_id:
        generation_tracker.register_job(payload.job_id, eval_id_str, "INSTRUMENTO")

    tracer = GenerationTracer(eval_id=eval_id_str, tipo_generacion="INSTRUMENTO")

    # Paso 1: Log de solicitud
    tracer.log_request_received(
        instrucciones=payload.instrucciones or f"Generar {payload.tipo_instrumento} para evaluación",
        modelo=modelo,
        tipo_instrumento=payload.tipo_instrumento,
        contexto_adicional=payload.contexto_adicional,
    )

    try:
        # Paso 2: Resolución del documento base (Plantilla estructurada o Archivo Subido)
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

        # Paso 3: Generación dinámica del esquema y ensamblado del prompt In-Context
        dynamic_schema = get_dynamic_json_schema(payload.tipo_instrumento)
        system_prompt, user_prompt = prompt_service.build_instrument_prompt(
            tipo_instrumento=payload.tipo_instrumento,
            prueba_json=payload.prueba_json,
            instrucciones=payload.instrucciones or "",
            contexto_adicional=payload.contexto_adicional,
            dynamic_schema=dynamic_schema,
            resumen_preguntas=base_doc_info["resumen_preguntas"],
        )
        schema_name = "DocumentoRubricaJSON" if payload.tipo_instrumento == "RUBRICA" else "DocumentoPautaCotejoJSON"
        tracer.log_prompt_assembled(system_prompt, user_prompt, schema_name)

        # Paso 4, 5 y 6: Invocación LLM, Raw log y Validación Pydantic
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

        # Paso 7: Persistencia garantizada en base de datos y Storage desde el servidor
        persisted_file = template_persistence_service.persist_generated_template(
            eval_id=eval_id_str,
            doc=doc,
            tipo_documento="INSTRUMENTO",
            ref_gestor=str(payload.ref_gestor) if payload.ref_gestor else None,
            nombre_docente=payload.nombre_docente,
        )

        # Guardar traza íntegra exitosa en disco (JSON y Markdown)
        tracer.save_trace_to_disk(status="EXITOSO")

        if payload.job_id:
            generation_tracker.complete_job(
                job_id=payload.job_id,
                archivo_id=persisted_file["id"],
                nombre_archivo=persisted_file["nombre"],
            )

        return GenerateResponse(
            success=True,
            data=doc,
            modelo_utilizado=metrics["modelo_utilizado"],
            latencia_segundos=metrics["latencia_segundos"],
            tokens=metrics["tokens"],
            chunks_utilizados=[],
            traza=tracer.get_summary(),
            archivo_id=persisted_file["id"],
            nombre_archivo=persisted_file["nombre"],
        )

    except Exception as e:
        logger.error(f"Error en generación de instrumento: {e}", exc_info=True)
        if payload.job_id:
            generation_tracker.fail_job(payload.job_id, str(e))
        tracer.log_error(type(e).__name__, str(e), status_code=500, exc=e)
        tracer.save_trace_to_disk(status="ERROR", error_detail=str(e))
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Fallo en motor generativo de instrumento: {str(e)}",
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
