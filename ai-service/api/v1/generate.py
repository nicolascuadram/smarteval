import logging
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from schemas.template_schemas import DocumentoPlantillaJSON, get_dynamic_json_schema
from services.config_service import config_service
from services.generation_service import generation_service
from services.prompt_service import prompt_service
from services.retrieval_service import retrieval_service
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


class GenerateInstrumentRequest(BaseModel):
    ref_evaluacion: UUID = Field(..., description="UUID de la evaluación asociada")
    tipo_instrumento: Literal["RUBRICA", "PAUTA_COTEJO"] = Field(
        default="RUBRICA", description="Tipo de instrumento a generar"
    )
    prueba_json: Dict[str, Any] = Field(
        ..., description="Estructura JSON completa o bloques de la prueba sobre la cual se genera el instrumento"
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


class GenerateResponse(BaseModel):
    success: bool = True
    data: DocumentoPlantillaJSON
    modelo_utilizado: str
    latencia_segundos: float
    tokens: Dict[str, int]
    chunks_utilizados: List[Dict[str, Any]] = Field(default_factory=list)
    traza: Dict[str, Any] = Field(default_factory=dict, description="Registro cronológico paso a paso de la petición")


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
        top_k_chunks = min(payload.num_preguntas + 2, 7) if payload.num_preguntas else 5
        chunks = await retrieval_service.retrieve_context(
            ref_evaluacion=eval_id_str,
            query=payload.instrucciones or f"Evaluación de {payload.tipo_evaluacion}",
            top_k=top_k_chunks,
            tracer=tracer,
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
            contexto_adicional=payload.contexto_adicional,
        )

        return GenerateResponse(
            success=True,
            data=doc,
            modelo_utilizado=metrics["modelo_utilizado"],
            latencia_segundos=metrics["latencia_segundos"],
            tokens=metrics["tokens"],
            chunks_utilizados=chunks,
            traza=tracer.get_summary(),
        )

    except Exception as e:
        logger.error(f"Error en generación de evaluación: {e}", exc_info=True)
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
        "Analiza las preguntas y contenido de una prueba ya existente y genera directamente una "
        "Rúbrica analítica (con 5 niveles graduados y ponderación al 100%) o una Lista de Cotejo "
        "sin latencia ni costo de vectorización RAG."
    ),
)
async def generate_instrument_endpoint(payload: GenerateInstrumentRequest) -> GenerateResponse:
    eval_id_str = str(payload.ref_evaluacion)
    modelo = payload.modelo_override or config_service.get_default_llm_model()

    tracer = GenerationTracer(eval_id=eval_id_str, tipo_generacion="INSTRUMENTO")

    # Paso 1: Log de solicitud
    tracer.log_request_received(
        instrucciones=payload.instrucciones or f"Generar {payload.tipo_instrumento} para evaluación",
        modelo=modelo,
        tipo_instrumento=payload.tipo_instrumento,
        contexto_adicional=payload.contexto_adicional,
    )

    try:
        # Paso 3: Generación dinámica del esquema y ensamblado del prompt In-Context
        dynamic_schema = get_dynamic_json_schema(payload.tipo_instrumento)
        system_prompt, user_prompt = prompt_service.build_instrument_prompt(
            tipo_instrumento=payload.tipo_instrumento,
            prueba_json=payload.prueba_json,
            instrucciones=payload.instrucciones or "",
            contexto_adicional=payload.contexto_adicional,
            dynamic_schema=dynamic_schema,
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
        )

        return GenerateResponse(
            success=True,
            data=doc,
            modelo_utilizado=metrics["modelo_utilizado"],
            latencia_segundos=metrics["latencia_segundos"],
            tokens=metrics["tokens"],
            chunks_utilizados=[],
            traza=tracer.get_summary(),
        )

    except Exception as e:
        logger.error(f"Error en generación de instrumento: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Fallo en motor generativo de instrumento: {str(e)}",
        )
