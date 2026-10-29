import logging
import os

from services.parsers.base import BaseParser
from services.parsers.docx_parser import DocxParser
from services.parsers.image_parser import ImageParser
from services.parsers.pdf_parser import PdfParser
from services.parsers.text_parser import TextParser
from services.parsers.youtube_parser import YouTubeParser

logger = logging.getLogger(__name__)


class ParserFactory:
    """
    Fábrica selectora de extractores multimodales según el tipo MIME y la extensión del archivo.
    """

    _parsers = {
        "pdf": PdfParser(),
        "docx": DocxParser(),
        "image": ImageParser(),
        "text": TextParser(),
        "youtube": YouTubeParser(),
    }

    @classmethod
    def get_parser(cls, mime_type: str = "", filename: str = "") -> BaseParser:
        mime = (mime_type or "").lower().strip()
        ext = os.path.splitext(filename.lower())[1].strip()

        # 1. Detección de PDF
        if "application/pdf" in mime or ext == ".pdf":
            return cls._parsers["pdf"]

        # 2. Detección de Word (.docx / .doc)
        if (
            "wordprocessingml" in mime
            or "msword" in mime
            or ext in (".docx", ".doc")
        ):
            return cls._parsers["docx"]

        # 3. Detección de Imágenes (VLM)
        if (
            mime.startswith("image/")
            or ext in (".png", ".jpg", ".jpeg", ".webp")
        ):
            return cls._parsers["image"]

        # 4. Detección de YouTube
        if "youtube" in mime or ext in (".youtube", ".yt") or "youtube" in filename.lower():
            return cls._parsers["youtube"]

        # 5. Detección de Texto plano / Markdown
        if (
            mime.startswith("text/")
            or ext in (".txt", ".md", ".csv", ".json")
        ):
            return cls._parsers["text"]

        logger.warning(
            f"Tipo no identificado (mime='{mime}', filename='{filename}'). Usando TextParser como fallback."
        )
        return cls._parsers["text"]
