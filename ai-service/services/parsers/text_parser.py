import logging
from services.parsers.base import BaseParser

logger = logging.getLogger(__name__)


class TextParser(BaseParser):
    """
    Extractor de texto para archivos planos (.txt, .md, .csv).
    Maneja codificación UTF-8 con fallback a Latin-1.
    """

    async def parse(self, file_bytes: bytes, filename: str, mime_type: str) -> str:
        try:
            try:
                content = file_bytes.decode("utf-8")
            except UnicodeDecodeError:
                logger.info(
                    f"Fallo UTF-8 en '{filename}', reintentando decodificación con Latin-1."
                )
                content = file_bytes.decode("latin-1")

            cleaned = content.replace("\x00", "").strip()
            if not cleaned:
                logger.warning(f"El archivo de texto '{filename}' está vacío.")
                return ""

            # Si no tiene ya encabezado, añadimos el nombre del archivo
            if not cleaned.startswith("#"):
                return f"# Documento: {filename}\n\n{cleaned}"
            return cleaned
        except Exception as e:
            logger.error(f"Error al leer archivo de texto '{filename}': {e}", exc_info=True)
            raise ValueError(f"Fallo al decodificar archivo de texto '{filename}': {str(e)}")
