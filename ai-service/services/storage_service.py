import logging

from core.config import settings
from core.supabase_client import get_supabase_client

logger = logging.getLogger(__name__)


class StorageService:
    """
    Servicio para interactuar con Supabase Storage de forma segura utilizando
    el cliente con Service Role.
    """

    def __init__(self, bucket_name: str = settings.STORAGE_BUCKET_MATERIAL):
        self.bucket_name = bucket_name

    def download_file(self, storage_path: str) -> bytes:
        """
        Descarga el binario de un archivo desde el bucket de Supabase Storage.
        """
        try:
            supabase = get_supabase_client()
            response = supabase.storage.from_(self.bucket_name).download(storage_path)
            if not response:
                raise FileNotFoundError(
                    f"No se pudo descargar el archivo de la ruta '{storage_path}' en el bucket '{self.bucket_name}'."
                )
            return response
        except Exception as e:
            logger.error(
                f"Error al descargar archivo desde Supabase Storage ({storage_path}): {e}",
                exc_info=True,
            )
            raise


storage_service = StorageService()
