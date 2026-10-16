import logging
import time
from typing import Any, Dict, List, Optional
import httpx
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field
from openai import AsyncOpenAI
from core.supabase_client import get_supabase_client
from services.config_service import config_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin", tags=["Administración de IA"])

# Caché ligera en memoria para el catálogo de modelos de OpenRouter (5 minutos)
_catalog_cache: Optional[List[Dict[str, Any]]] = None
_catalog_cache_time: float = 0.0


# Schemas Pydantic
class UpdateConfigDTO(BaseModel):
    openrouter_api_key: Optional[str] = Field(None, description="Nueva clave API de OpenRouter")
    modelo_embedding: Optional[str] = Field(None, description="Modelo para embeddings")
    dimension_embedding: Optional[int] = Field(None, description="Dimensión de los embeddings")
    modelo_vlm: Optional[str] = Field(None, description="Modelo de visión (VLM)")
    modelo_llm_defecto: Optional[str] = Field(None, description="Modelo generativo por defecto")
    modelos_llm_disponibles: Optional[List[Dict[str, Any]]] = Field(
        None, description="Lista de modelos generativos habilitados para docentes"
    )


class ValidateKeyDTO(BaseModel):
    api_key: Optional[str] = Field(None, description="Clave API a validar (opcional, usa la activa si se omite)")


class ProbeEmbeddingDTO(BaseModel):
    model_id: str = Field(..., description="ID del modelo de embeddings en OpenRouter")


class MigrateDimensionDTO(BaseModel):
    new_dimension: int = Field(..., description="Nueva dimensión vectorial para la base de datos", ge=128, le=4096)


@router.get("/config")
async def get_config() -> Dict[str, Any]:
    """Obtiene la configuración actual de IA del sistema con clave enmascarada."""
    try:
        return config_service.get_sanitized_config()
    except Exception as e:
        logger.error(f"Error al obtener configuración de IA: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al consultar la configuración: {str(e)}",
        )


@router.put("/config")
async def update_config(body: UpdateConfigDTO) -> Dict[str, Any]:
    """Actualiza los parámetros globales de IA en Supabase e invalida la caché."""
    try:
        updates = body.model_dump(exclude_unset=True)
        updated = config_service.update_config(updates)
        return updated
    except Exception as e:
        logger.error(f"Error al actualizar configuración de IA: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al actualizar la configuración: {str(e)}",
        )


@router.post("/validate-key")
async def validate_openrouter_key(body: ValidateKeyDTO) -> Dict[str, Any]:
    """
    Verifica una API Key contra el endpoint oficial de OpenRouter (GET /api/v1/auth/key).
    Informa la validez, cuotas, consumo y si es cuenta gratuita.
    """
    key_to_check = (body.api_key or "").strip() or config_service.get_active_api_key()
    if not key_to_check:
        return {
            "valid": False,
            "message": "No se ha provisto ninguna clave API para validar.",
        }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                "https://openrouter.ai/api/v1/auth/key",
                headers={"Authorization": f"Bearer {key_to_check}"},
            )

        if resp.status_code == 200:
            data = resp.json().get("data", {})
            return {
                "valid": True,
                "label": data.get("label", "Sin etiqueta"),
                "usage": data.get("usage", 0.0),
                "limit": data.get("limit"),
                "is_free_tier": data.get("is_free_tier", False),
                "rate_limit": data.get("rate_limit", {}),
                "message": "Clave API válida y conectada exitosamente.",
            }
        elif resp.status_code == 401:
            return {
                "valid": False,
                "message": "Clave API inválida o revocada en OpenRouter (401 Unauthorized).",
            }
        else:
            return {
                "valid": False,
                "message": f"Respuesta inesperada de OpenRouter ({resp.status_code}): {resp.text}",
            }
    except Exception as e:
        logger.error(f"Error al validar clave en OpenRouter: {e}", exc_info=True)
        return {
            "valid": False,
            "message": f"Error de conexión al verificar la clave: {str(e)}",
        }


@router.get("/openrouter-catalog")
async def get_openrouter_catalog() -> Dict[str, Any]:
    """
    Consulta el catálogo de modelos disponibles en OpenRouter y clasifica
    los modelos generativos, multimodales y gratuitos.
    """
    global _catalog_cache, _catalog_cache_time
    now = time.time()

    if _catalog_cache and (now - _catalog_cache_time < 300):
        return {"models": _catalog_cache, "cached": True}

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get("https://openrouter.ai/api/v1/models")

        if resp.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"OpenRouter devolvió código {resp.status_code} al consultar el catálogo.",
            )

        data = resp.json().get("data", [])
        parsed_models = []

        for m in data:
            model_id = m.get("id", "")
            pricing = m.get("pricing", {})
            p_prompt = float(pricing.get("prompt", 0) or 0)
            p_compl = float(pricing.get("completion", 0) or 0)
            is_free = (p_prompt == 0.0 and p_compl == 0.0) or (":free" in model_id)

            arch = m.get("architecture", {})
            out_modalities = arch.get("output_modalities", []) or []
            in_modalities = arch.get("input_modalities", []) or []

            is_embedding = "embeddings" in out_modalities or "embedding" in model_id.lower()
            is_multimodal = "image" in in_modalities or "image" in out_modalities

            parsed_models.append({
                "id": model_id,
                "name": m.get("name") or model_id,
                "description": m.get("description", ""),
                "context_length": m.get("context_length", 0),
                "is_free": is_free,
                "is_embedding": is_embedding,
                "is_multimodal": is_multimodal,
                "pricing": {
                    "prompt": p_prompt,
                    "completion": p_compl,
                },
            })

        _catalog_cache = parsed_models
        _catalog_cache_time = now
        return {"models": _catalog_cache, "cached": False}

    except Exception as e:
        logger.error(f"Error al obtener catálogo de OpenRouter: {e}", exc_info=True)
        # Si falla la red exterior, retornar catálogo mínimo de emergencia
        fallback = [
            {
                "id": "google/gemini-2.5-flash",
                "name": "Gemini 2.5 Flash",
                "description": "Rápido y excelente precisión para rúbricas",
                "context_length": 1000000,
                "is_free": False,
                "is_embedding": False,
                "is_multimodal": True,
            },
            {
                "id": "deepseek/deepseek-v4-flash:free",
                "name": "DeepSeek V4 Flash (Free)",
                "description": "Gratuito, veloz y excelente razonamiento",
                "context_length": 128000,
                "is_free": True,
                "is_embedding": False,
                "is_multimodal": False,
            },
            {
                "id": "google/gemma-4-31b:free",
                "name": "Gemma 4 31B (Free)",
                "description": "Gratuito, sobresaliente en seguimiento de instrucciones",
                "context_length": 128000,
                "is_free": True,
                "is_embedding": False,
                "is_multimodal": False,
            },
            {
                "id": "qwen/qwen3.8-27b:free",
                "name": "Qwen 3.8 27B (Free)",
                "description": "Gratuito, gran solidez en esquemas estructurados",
                "context_length": 128000,
                "is_free": True,
                "is_embedding": False,
                "is_multimodal": False,
            },
            {
                "id": "liquid/lfm-2.5-embedding-350m",
                "name": "LFM 2.5 Embedding 350M (Free)",
                "description": "Embeddings de texto compactos de 1024 dimensiones",
                "context_length": 8192,
                "is_free": True,
                "is_embedding": True,
                "is_multimodal": False,
            },
            {
                "id": "openai/text-embedding-3-small",
                "name": "Text Embedding 3 Small",
                "description": "Modelo de 1536 dimensiones estándar de OpenAI",
                "context_length": 8191,
                "is_free": False,
                "is_embedding": True,
                "is_multimodal": False,
            }
        ]
        return {"models": fallback, "cached": True, "error": str(e)}


@router.post("/probe-embedding")
async def probe_embedding_model(body: ProbeEmbeddingDTO) -> Dict[str, Any]:
    """
    Sonda dimensional en vivo: Genera un vector de prueba para determinar la dimensión
    real del modelo y comparar su compatibilidad con la base de datos actual.
    """
    api_key = config_service.get_active_api_key()
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Se requiere una API Key de OpenRouter configurada para sondear el modelo.",
        )

    current_db_dim = config_service.get_embedding_dimension()

    # Mapeo conocido rápido para evitar llamadas si el usuario no tiene créditos
    known_dimensions = {
        "openai/text-embedding-3-small": 1536,
        "openai/text-embedding-3-large": 3072,
        "openai/text-embedding-ada-002": 1536,
        "liquid/lfm-2.5-embedding-350m": 1024,
        "liquid/lfm2.5-embedding-350m": 1024,
        "nvidia/nemotron-3-embed-1b": 2048,
        "nvidia/llama-nemotron-embed-vl-1b-v2": 2048,
    }

    norm_id = body.model_id.lower().replace(":free", "").strip()

    # Intentar sonda en vivo primero
    try:
        client = AsyncOpenAI(
            base_url="https://openrouter.ai/api/v1",
            api_key=api_key,
        )
        resp = await client.embeddings.create(
            model=body.model_id,
            input=["test"],
        )
        if resp.data and len(resp.data) > 0:
            detected_dim = len(resp.data[0].embedding)
            return {
                "model_id": body.model_id,
                "detected_dimension": detected_dim,
                "current_db_dimension": current_db_dim,
                "is_compatible": (detected_dim == current_db_dim),
                "source": "live_probe",
            }
    except Exception as e:
        logger.warning(
            f"Fallo en la sonda en vivo de embeddings para {body.model_id}: {e}. "
            "Intentando resolver vía registro de dimensiones conocidas."
        )

    # Fallback al registro de dimensiones conocidas si la API Key no tiene saldo o da 402
    if norm_id in known_dimensions:
        detected_dim = known_dimensions[norm_id]
        return {
            "model_id": body.model_id,
            "detected_dimension": detected_dim,
            "current_db_dimension": current_db_dim,
            "is_compatible": (detected_dim == current_db_dim),
            "source": "known_registry",
            "warning": "Dimensión obtenida del catálogo conocido debido a restricciones de API/créditos.",
        }

    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail=f"No se pudo determinar la dimensión del modelo '{body.model_id}'. Verifique que el modelo soporte la API de Embeddings o que la API Key esté activa.",
    )


@router.post("/migrate-dimension")
async def migrate_dimension(body: MigrateDimensionDTO) -> Dict[str, Any]:
    """
    Ejecuta el procedimiento seguro cambiar_dimension_embeddings en Supabase
    para adaptar la estructura vectorial de PostgreSQL a la dimensión requerida.
    """
    try:
        supabase = get_supabase_client()
        res = supabase.rpc(
            "cambiar_dimension_embeddings",
            {"nueva_dimension": body.new_dimension},
        ).execute()

        config_service.invalidate_cache()

        return {
            "status": "success",
            "new_dimension": body.new_dimension,
            "message": f"La base de datos fue adaptada exitosamente a {body.new_dimension} dimensiones.",
        }
    except Exception as e:
        logger.error(f"Error al cambiar dimensión en base de datos: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al ejecutar la migración dimensional en Postgres: {str(e)}",
        )
