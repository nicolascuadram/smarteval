import logging
from uuid import UUID
from typing import Optional
from fastapi import APIRouter, BackgroundTasks, HTTPException, status
from pydantic import BaseModel, Field
from services.indexing_service import indexing_service

logger = logging.getLogger(__name__)

router = APIRouter()


class IndexRequest(BaseModel):
    archivo_id: UUID = Field(
        ..., description="Identificador único UUID del archivo en tabla_archivo"
    )
    ref_evaluacion: UUID = Field(
        ..., description="Identificador único UUID de la evaluación asociada"
    )


class IndexResponse(BaseModel):
    status: str = Field(..., json_schema_extra={"example": "queued"})
    message: str = Field(..., json_schema_extra={"example": "Indexación iniciada en segundo plano"})
    archivo_id: str


class StatusResponse(BaseModel):
    archivo_id: str
    nombre: Optional[str] = None
    estado_indexacion: str
    es_contexto_ia: Optional[bool] = None
    chunks_count: int


@router.post(
    "/index",
    response_model=IndexResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Encolar indexación asíncrona de archivo",
    description=(
        "Recibe el identificador del archivo y la evaluación, responde de inmediato con 202 Accepted "
        "y delega la extracción multimodal, chunking y vectorización a una tarea en segundo plano."
    ),
)
async def index_file_endpoint(
    payload: IndexRequest, background_tasks: BackgroundTasks
) -> IndexResponse:
    archivo_id_str = str(payload.archivo_id)
    ref_evaluacion_str = str(payload.ref_evaluacion)

    logger.info(
        f"Recibida solicitud de indexación para archivo '{archivo_id_str}' (evaluación '{ref_evaluacion_str}')."
    )

    # Delegar la ejecución asíncrona mediante BackgroundTasks
    background_tasks.add_task(
        indexing_service.index_file, archivo_id_str, ref_evaluacion_str
    )

    return IndexResponse(
        status="queued",
        message="Indexación iniciada en segundo plano",
        archivo_id=archivo_id_str,
    )


@router.delete(
    "/index/{archivo_id}",
    summary="Desindexar archivo y purgar vectores",
    description="Elimina todos los vectores asociados a este archivo en tabla_vector y reinicia su estado a NOT_INDEXED.",
)
async def delete_index_endpoint(archivo_id: UUID):
    try:
        res = await indexing_service.delete_index(str(archivo_id))
        return res
    except Exception as e:
        logger.error(f"Error al desindexar archivo '{archivo_id}': {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Fallo al desindexar archivo: {str(e)}",
        )


@router.get(
    "/status/{archivo_id}",
    response_model=StatusResponse,
    summary="Consultar estado de indexación",
    description="Consulta el estado actual de indexación y el número de chunks almacenados en tabla_vector.",
)
async def get_status_endpoint(archivo_id: UUID) -> StatusResponse:
    try:
        status_data = await indexing_service.get_status(str(archivo_id))
        return StatusResponse(**status_data)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        logger.error(
            f"Error al consultar estado de archivo '{archivo_id}': {e}", exc_info=True
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Fallo al consultar estado: {str(e)}",
        )
