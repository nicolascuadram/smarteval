import io
import logging
import docx
from services.parsers.base import BaseParser

logger = logging.getLogger(__name__)


class DocxParser(BaseParser):
    """
    Extractor de texto estructurado para documentos Microsoft Word (.docx).
    Preserva jerarquías de encabezados, listas y convierte tablas a sintaxis Markdown.
    """

    async def parse(self, file_bytes: bytes, filename: str, mime_type: str) -> str:
        try:
            doc = docx.Document(io.BytesIO(file_bytes))
            sections = []

            # 1. Extraer párrafos y encabezados
            for p in doc.paragraphs:
                text = p.text.strip()
                if not text:
                    continue

                style_name = p.style.name.lower() if p.style else ""
                if "heading 1" in style_name:
                    sections.append(f"# {text}")
                elif "heading 2" in style_name:
                    sections.append(f"## {text}")
                elif "heading 3" in style_name:
                    sections.append(f"### {text}")
                elif "list" in style_name or "bullet" in style_name:
                    sections.append(f"* {text}")
                else:
                    sections.append(text)

            # 2. Extraer tablas a formato Markdown
            for t_idx, table in enumerate(doc.tables):
                if not table.rows:
                    continue

                table_lines = [f"\n### Tabla {t_idx + 1}"]
                header_cells = [cell.text.strip().replace("\n", " ") for cell in table.rows[0].cells]
                table_lines.append("| " + " | ".join(header_cells) + " |")
                table_lines.append("| " + " | ".join(["---"] * len(header_cells)) + " |")

                for row in table.rows[1:]:
                    row_cells = [cell.text.strip().replace("\n", " ") for cell in row.cells]
                    table_lines.append("| " + " | ".join(row_cells) + " |")

                sections.append("\n".join(table_lines))

            result = "\n\n".join(sections).replace("\x00", "").strip()
            return result
        except Exception as e:
            logger.error(f"Error al procesar archivo DOCX '{filename}': {e}", exc_info=True)
            raise ValueError(f"Fallo al extraer contenido del DOCX '{filename}': {str(e)}")
