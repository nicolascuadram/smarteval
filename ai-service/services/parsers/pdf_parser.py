import io
import logging
import re
from collections import Counter
from pypdf import PdfReader
from services.parsers.base import BaseParser

logger = logging.getLogger(__name__)

# Patrón para líneas que son meramente números de página o separadores
PAGE_NUMBER_REGEX = re.compile(
    r"^(p[aá]g(ina)?\.?|p\.)?\s*\d+(\s*(de|/)\s*\d+)?$",
    re.IGNORECASE
)


class PdfParser(BaseParser):
    """
    Extractor de texto estructurado para documentos PDF utilizando pypdf.
    Organiza el contenido jerárquicamente por páginas en formato Markdown,
    con filtrado estadístico anti-ruido (membretes/cabeceras repetitivas)
    y supresión de secciones vacías.
    """

    def _clean_page_lines(self, raw_text: str) -> list[str]:
        """Divide el texto de una página en líneas no vacías y sanitizadas."""
        lines = []
        for line in raw_text.replace("\x00", "").splitlines():
            trimmed = line.strip()
            if trimmed:
                lines.append(trimmed)
        return lines

    def _detect_boilerplate(self, pages_lines: list[list[str]], total_pages: int) -> set[str]:
        """
        Detecta líneas recurrentes (cabeceras, pies de página institucionales)
        que aparecen en más del 40% de las páginas si el documento tiene >= 3 páginas.
        """
        if total_pages < 3:
            return set()

        line_counts = Counter()
        for page_lines in pages_lines:
            unique_lines_in_page = set(page_lines)
            for line in unique_lines_in_page:
                # Filtrar líneas típicas de encabezados de cátedra / footer
                if 5 <= len(line) <= 180:
                    line_counts[line] += 1

        threshold = max(2, int(total_pages * 0.45))
        boilerplate = {line for line, count in line_counts.items() if count >= threshold}
        if boilerplate:
            logger.info(
                f"Detectadas {len(boilerplate)} líneas recurrentes (boilerplate/membretes) en PDF ({total_pages} págs)."
            )
        return boilerplate

    async def parse(self, file_bytes: bytes, filename: str, mime_type: str) -> str:
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            total_pages = len(reader.pages)
            if total_pages == 0:
                logger.warning(f"El archivo PDF '{filename}' no contiene páginas.")
                return ""

            # 1. Extraer líneas preliminares de cada página
            pages_raw_lines: list[list[str]] = []
            for page in reader.pages:
                text = page.extract_text() or ""
                pages_raw_lines.append(self._clean_page_lines(text))

            # 2. Detectar líneas recurrentes (cabeceras/pies de página institucionales)
            boilerplate = self._detect_boilerplate(pages_raw_lines, total_pages)

            # 3. Filtrar y reconstruir cada página
            sections = []
            for idx, lines in enumerate(pages_raw_lines):
                filtered_lines = []
                for line in lines:
                    # Ignorar si es boilerplate recurrente
                    if line in boilerplate:
                        continue
                    # Ignorar si es un número de página aislado
                    if PAGE_NUMBER_REGEX.match(line):
                        continue
                    filtered_lines.append(line)

                cleaned_body = "\n".join(filtered_lines).strip()

                # Requisito de contenido significativo: al menos 15 caracteres y letras
                has_meaningful_content = (
                    len(cleaned_body) >= 15 and 
                    any(c.isalpha() for c in cleaned_body)
                )

                if has_meaningful_content:
                    sections.append(f"## Página {idx + 1}\n\n{cleaned_body}")

            if not sections:
                logger.warning(
                    f"El archivo PDF '{filename}' ({total_pages} páginas) no contiene texto extraíble con contenido significativo."
                )
                return ""

            return "\n\n".join(sections)
        except Exception as e:
            logger.error(f"Error al procesar archivo PDF '{filename}': {e}", exc_info=True)
            raise ValueError(f"Fallo al extraer contenido del PDF '{filename}': {str(e)}")
