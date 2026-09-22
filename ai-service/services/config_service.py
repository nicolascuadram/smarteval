import logging
import time
from typing import Any, Dict, List, Optional
from core.config import settings
from core.supabase_client import get_supabase_client

logger = logging.getLogger(__name__)


def mask_api_key(key: Optional[str]) -> str:
    """
    Enmascara una API Key para visualización segura en la interfaz.
    Ej: sk-or-v1-abc...xyz -> sk-or-••••••••xyz
    """
    if not key:
        return ""
    key = key.strip()
    if len(key) <= 8:
        return "••••••••"
    return f"{key[:6]}••••••••{key[-4:]}"


class ConfigService:
    """
    Servicio de configuración global de IA centralizado en PostgreSQL con
    caché en memoria de corta duración para evitar sobrecarga a la base de datos.
    """

    def __init__(self, cache_ttl_seconds: int = 60):
        self.cache_ttl = cache_ttl_seconds
        self._cached_config: Optional[Dict[str, Any]] = None
        self._last_fetch_time: float = 0.0

    def _fetch_from_db(self) -> Dict[str, Any]:
        """Recupera la configuración de tabla_configuracion_ia desde Supabase."""
        try:
            supabase = get_supabase_client()
            res = (
                supabase.table("tabla_configuracion_ia")
                .select("*")
                .eq("id", 1)
                .maybe_single()
                .execute()
            )
            if res and res.data:
                return res.data
        except Exception as e:
            logger.warning(
                f"No se pudo consultar tabla_configuracion_ia desde Supabase: {e}. "
                "Se utilizarán las variables de entorno locales como respaldo."
            )
        
        # Fallback predeterminado a settings
        return {
            "id": 1,
            "openrouter_api_key": settings.OPENROUTER_API_KEY,
            "modelo_embedding": settings.DEFAULT_MODEL_EMBEDDING,
            "dimension_embedding": 1536,
            "modelo_vlm": "google/gemini-2.5-flash",
            "modelo_llm_defecto": settings.DEFAULT_MODEL_LLM,
            "modelos_llm_disponibles": [
                {
                    "id": "google/gemini-2.5-flash",
                    "nombre": "Gemini 2.5 Flash",
                    "es_defecto": True,
                    "es_gratuito": False,
                    "descripcion": "Rápido y excelente precisión para rúbricas",
                },
                {
                    "id": "deepseek/deepseek-v4-flash:free",
                    "nombre": "DeepSeek V4 Flash (Free)",
                    "es_defecto": False,
                    "es_gratuito": True,
                    "descripcion": "Gratuito, veloz y excelente razonamiento",
                },
                {
                    "id": "google/gemma-4-31b:free",
                    "nombre": "Gemma 4 31B (Free)",
                    "es_defecto": False,
                    "es_gratuito": True,
                    "descripcion": "Gratuito, sobresaliente en seguimiento de instrucciones",
                },
                {
                    "id": "qwen/qwen3.8-27b:free",
                    "nombre": "Qwen 3.8 27B (Free)",
                    "es_defecto": False,
                    "es_gratuito": True,
                    "descripcion": "Gratuito, gran solidez en esquemas estructurados",
                },
            ],
        }

    def get_config(self, force_refresh: bool = False) -> Dict[str, Any]:
        """
        Retorna la configuración completa del sistema, utilizando caché en memoria
        a menos que haya expirado o se fuerce el refresco.
        """
        now = time.time()
        if (
            force_refresh
            or self._cached_config is None
            or (now - self._last_fetch_time > self.cache_ttl)
        ):
            self._cached_config = self._fetch_from_db()
            self._last_fetch_time = now
        return self._cached_config

    def invalidate_cache(self) -> None:
        """Invalida la caché en memoria forzando una nueva lectura en la próxima consulta."""
        self._cached_config = None
        self._last_fetch_time = 0.0

    def get_active_api_key(self) -> str:
        """Retorna la API Key activa para OpenRouter."""
        cfg = self.get_config()
        key = cfg.get("openrouter_api_key")
        if key and key.strip():
            return key.strip()
        return settings.OPENROUTER_API_KEY.strip()

    def get_embedding_model(self) -> str:
        """Retorna el modelo de embeddings activo."""
        cfg = self.get_config()
        return cfg.get("modelo_embedding") or settings.DEFAULT_MODEL_EMBEDDING

    def get_embedding_dimension(self) -> int:
        """Retorna la dimensión vectorial configurada en la base de datos."""
        cfg = self.get_config()
        return int(cfg.get("dimension_embedding") or 1536)

    def get_vlm_model(self) -> str:
        """Retorna el modelo VLM para análisis visual."""
        cfg = self.get_config()
        return cfg.get("modelo_vlm") or "google/gemini-2.5-flash"

    def get_default_llm(self) -> str:
        """Retorna el modelo generativo por defecto."""
        cfg = self.get_config()
        return cfg.get("modelo_llm_defecto") or settings.DEFAULT_MODEL_LLM

    get_default_llm_model = get_default_llm

    def get_available_llms(self) -> List[Dict[str, Any]]:
        """Retorna los modelos generativos habilitados para los docentes."""
        cfg = self.get_config()
        return cfg.get("modelos_llm_disponibles") or []

    def get_sanitized_config(self) -> Dict[str, Any]:
        """
        Retorna la configuración para la interfaz de administración
        con la clave API enmascarada para evitar exposiciones inseguras.
        """
        cfg = self.get_config()
        raw_key = cfg.get("openrouter_api_key") or settings.OPENROUTER_API_KEY
        return {
            "id": cfg.get("id", 1),
            "has_api_key": bool(raw_key and raw_key.strip()),
            "openrouter_api_key_masked": mask_api_key(raw_key),
            "modelo_embedding": self.get_embedding_model(),
            "dimension_embedding": self.get_embedding_dimension(),
            "modelo_vlm": self.get_vlm_model(),
            "modelo_llm_defecto": self.get_default_llm(),
            "modelos_llm_disponibles": self.get_available_llms(),
            "updated_at": cfg.get("updated_at"),
        }

    def update_config(self, updates: Dict[str, Any]) -> Dict[str, Any]:
        """
        Actualiza los parámetros de configuración en Supabase e invalida la caché.
        """
        supabase = get_supabase_client()
        payload = {}

        if "openrouter_api_key" in updates and updates["openrouter_api_key"] is not None:
            # Solo actualizar la clave si no viene vacía
            key_val = str(updates["openrouter_api_key"]).strip()
            if key_val:
                payload["openrouter_api_key"] = key_val

        if "modelo_embedding" in updates and updates["modelo_embedding"]:
            payload["modelo_embedding"] = str(updates["modelo_embedding"]).strip()

        if "dimension_embedding" in updates and updates["dimension_embedding"]:
            payload["dimension_embedding"] = int(updates["dimension_embedding"])

        if "modelo_vlm" in updates and updates["modelo_vlm"]:
            payload["modelo_vlm"] = str(updates["modelo_vlm"]).strip()

        if "modelo_llm_defecto" in updates and updates["modelo_llm_defecto"]:
            payload["modelo_llm_defecto"] = str(updates["modelo_llm_defecto"]).strip()

        if "modelos_llm_disponibles" in updates and updates["modelos_llm_disponibles"] is not None:
            payload["modelos_llm_disponibles"] = updates["modelos_llm_disponibles"]

        if payload:
            supabase.table("tabla_configuracion_ia").update(payload).eq("id", 1).execute()
            self.invalidate_cache()

        return self.get_sanitized_config()


config_service = ConfigService()
