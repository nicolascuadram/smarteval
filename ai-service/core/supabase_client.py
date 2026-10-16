import logging
from typing import Optional
from supabase import create_client, Client
from core.config import settings

logger = logging.getLogger(__name__)

_supabase_client: Optional[Client] = None


def get_supabase_client() -> Client:
    """
    Retorna una instancia singleton del cliente Supabase autenticado
    con la Service Role Key para operaciones de background y RAG.
    """
    global _supabase_client
    if _supabase_client is None:
        if not settings.SUPABASE_SERVICE_ROLE_KEY:
            logger.warning(
                "SUPABASE_SERVICE_ROLE_KEY no está configurada. "
                "Las operaciones de persistencia en la base de datos fallarán."
            )
        _supabase_client = create_client(
            supabase_url=settings.INTERNAL_SUPABASE_URL,
            supabase_key=settings.SUPABASE_SERVICE_ROLE_KEY or "dummy-key-for-init"
        )
    return _supabase_client
