import io
import logging
from pypdf import PdfReader
from services.parsers.base import BaseParser

logger = logging.getLogger(__name__)


class PdfParser(BaseParser):
    """
    Extractor de texto estructurado para documentos PDF utilizando pypdf.
    Organiza el contenido jerárquicamente por páginas en formato Markdown.
    """

    async def parse(self, file_bytes: bytes, filename: str, mime_type: str) -> str:
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            total_pages = len(reader.pages)
            sections = []

            for idx, page in enumerate(reader.pages):
                page_text = page.extract_text() or ""
                # Sanitizar caracteres nulos y secuencias incompatibles con PostgreSQL
                cleaned_text = page_text.replace("\x00", "").strip()

                if cleaned_text:
                    sections.append(f"## Página {idx + 1}\n\n{cleaned_text}")

            if not sections:
                logger.warning(
                    f"El archivo PDF '{filename}' ({total_pages} páginas) no contiene texto extraíble."
                )
                return ""

            return "\n\n".join(sections)
        except Exception as e:
            logger.error(f"Error al procesar archivo PDF '{filename}': {e}", exc_info=True)
            raise ValueError(f"Fallo al extraer contenido del PDF '{filename}': {str(e)}")
