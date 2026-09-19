import logging
from fastapi import APIRouter, HTTPException
from core.config import settings
from core.supabase_client import get_supabase_client

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("/health", summary="Diagnóstico de salud del servicio")
async def health_check():
    """
    Endpoint de comprobación de salud básica para el microservicio de IA.
    Retorna 200 OK si el contenedor está levantado y recibiendo peticiones.
    """
    return {
        "status": "ok",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION
    }


@router.get("/db-health", summary="Diagnóstico de conectividad con Supabase")
async def db_health_check():
    """
    Comprueba que el cliente interno de Supabase puede comunicarse
    con el backend y leer la tabla de configuración.
    """
    try:
        client = get_supabase_client()
        response = (
            client.table("tabla_configuracion")
            .select("clave, valor")
            .eq("clave", "MODELO_LLM_ACTIVO")
            .limit(1)
            .execute()
        )
        
        modelo_activo = settings.DEFAULT_MODEL_LLM
        if response.data and len(response.data) > 0:
            modelo_activo = response.data[0].get("valor", settings.DEFAULT_MODEL_LLM)

        return {
            "status": "healthy",
            "database": "connected",
            "internal_url": settings.INTERNAL_SUPABASE_URL,
            "active_llm_model": modelo_activo
        }
    except Exception as e:
        logger.error(f"Error al verificar conectividad con Supabase: {str(e)}")
        raise HTTPException(
            status_code=503,
            detail={
                "status": "unhealthy",
                "database": "unreachable",
                "error": str(e)
            }
        )
