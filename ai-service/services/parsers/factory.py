import logging
import os

from services.parsers.base import BaseParser
from services.parsers.docx_parser import DocxParser
from services.parsers.image_parser import ImageParser
from services.parsers.pdf_parser import PdfParser
from services.parsers.pptx_parser import PptxParser
from services.parsers.text_parser import TextParser
from services.parsers.xlsx_parser import XlsxParser
from services.parsers.youtube_parser import YouTubeParser

logger = logging.getLogger(__name__)

# Extensiones de código fuente y texto plano admitidas para extracción directa
CODE_AND_TEXT_EXTENSIONS = {
    ".txt",
    ".md",
    ".csv",
    ".json",
    ".py",
    ".java",
    ".c",
    ".cpp",
    ".h",
    ".hpp",
    ".cs",
    ".js",
    ".ts",
    ".jsx",
    ".tsx",
    ".sql",
    ".html",
    ".css",
    ".r",
    ".m",
    ".sh",
    ".yaml",
    ".yml",
    ".xml",
}

# Tipos MIME que representan texto plano, estructurado o scripts
TEXT_AND_CODE_MIMES = {
    "application/json",
    "application/sql",
    "application/javascript",
    "application/x-javascript",
    "application/typescript",
    "application/xml",
    "application/x-yaml",
    "application/x-sh",
}

# Extensiones binarias explícitamente no indexables
NON_INDEXABLE_EXTENSIONS = {
    # Audio
    ".mp3",
    ".wav",
    ".ogg",
    ".m4a",
    ".flac",
    ".aac",
    ".wma",
    # Video
    ".mp4",
    ".webm",
    ".avi",
    ".mov",
    ".mkv",
    ".wmv",
    ".flv",
    # Comprimidos
    ".zip",
    ".rar",
    ".7z",
    ".tar",
    ".gz",
    ".bz2",
    ".xz",
    # Ejecutables y binarios
    ".exe",
    ".bin",
    ".iso",
    ".dll",
    ".so",
    ".dylib",
    ".dmg",
    ".msi",
    ".apk",
}


class ParserFactory:
    """
    Fábrica selectora de extractores multimodales según el tipo MIME y la extensión del archivo.
    Soporta PDF, DOCX, PPTX, XLSX, imágenes, YouTube, código fuente y texto plano.
    Rechaza de forma segura formatos binarios no indexables (audio, video local, comprimidos, ejecutables).
    """

    _parsers = {
        "pdf": PdfParser(),
        "docx": DocxParser(),
        "pptx": PptxParser(),
        "xlsx": XlsxParser(),
        "image": ImageParser(),
        "text": TextParser(),
        "youtube": YouTubeParser(),
    }

    @classmethod
    def get_parser(cls, mime_type: str = "", filename: str = "") -> BaseParser:
        mime = (mime_type or "").lower().strip()
        ext = os.path.splitext((filename or "").lower())[1].strip()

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

        # 3. Detección de PowerPoint (.pptx / .ppt)
        if (
            "presentationml" in mime
            or "powerpoint" in mime
            or ext in (".pptx", ".ppt")
        ):
            return cls._parsers["pptx"]

        # 4. Detección de Excel (.xlsx / .xls)
        if (
            "spreadsheetml" in mime
            or "excel" in mime
            or ext in (".xlsx", ".xls")
        ):
            return cls._parsers["xlsx"]

        # 5. Detección de Imágenes (VLM)
        if (
            mime.startswith("image/")
            or ext in (".png", ".jpg", ".jpeg", ".webp")
        ):
            return cls._parsers["image"]

        # 6. Detección de YouTube
        if "youtube" in mime or ext in (".youtube", ".yt") or "youtube" in (filename or "").lower():
            return cls._parsers["youtube"]

        # 7. Detección de Texto plano, Markdown y Código fuente
        if (
            mime.startswith("text/")
            or mime in TEXT_AND_CODE_MIMES
            or ext in CODE_AND_TEXT_EXTENSIONS
        ):
            return cls._parsers["text"]

        # 8. Rechazo explícito y seguro de binarios o formatos no indexables
        logger.warning(
            f"Formato no soportado para indexación RAG: filename='{filename}', mime='{mime}', ext='{ext}'"
        )
        raise ValueError(
            f"Formato de archivo no soportado para indexación RAG: {filename} ({mime_type})"
        )
