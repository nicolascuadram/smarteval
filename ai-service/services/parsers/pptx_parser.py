import io
import logging
import re
import defusedxml.ElementTree as ET
import zipfile

try:
    import pptx
except ImportError:
    pptx = None  # type: ignore

from services.parsers.base import BaseParser

logger = logging.getLogger(__name__)


class PptxParser(BaseParser):
    """
    Extractor de texto estructurado para presentaciones Microsoft PowerPoint (.pptx).
    Extrae títulos, contenido de diapositivas, formas de texto, tablas tabuladas en Markdown
    y notas del orador del docente.
    """

    async def parse(self, file_bytes: bytes, filename: str, mime_type: str) -> str:
        try:
            if pptx is None:
                return self._parse_with_stdlib(file_bytes, filename)

            prs = pptx.Presentation(io.BytesIO(file_bytes))
            slides_content = []

            for idx, slide in enumerate(prs.slides, start=1):
                slide_lines = []

                # 1. Determinar título de la diapositiva
                slide_title = ""
                title_shape = None
                try:
                    if slide.shapes.title and slide.shapes.title.has_text_frame:
                        slide_title = slide.shapes.title.text.strip().replace("\n", " ")
                        title_shape = slide.shapes.title
                except Exception:
                    pass

                if slide_title:
                    slide_lines.append(f"## Diapositiva {idx}: {slide_title}")
                else:
                    slide_lines.append(f"## Diapositiva {idx}")

                # 2. Extraer formas de texto y tablas
                table_count = 0
                for shape in slide.shapes:
                    # Si es el shape del título que ya procesamos, omitir para no duplicar
                    if title_shape and shape == title_shape:
                        continue

                    # Extraer texto de formas y cuadros de texto
                    if shape.has_text_frame:
                        for paragraph in shape.text_frame.paragraphs:
                            p_text = paragraph.text.strip()
                            if p_text:
                                slide_lines.append(p_text)

                    # Extraer tablas formateadas como Markdown
                    if shape.has_table:
                        table = shape.table
                        rows = list(table.rows)
                        if rows:
                            table_count += 1
                            table_lines = [f"\n### Tabla {table_count}"]
                            header_cells = [
                                cell.text.strip().replace("\n", " ") for cell in rows[0].cells
                            ]
                            table_lines.append("| " + " | ".join(header_cells) + " |")
                            table_lines.append("| " + " | ".join(["---"] * len(header_cells)) + " |")

                            for row in rows[1:]:
                                row_cells = [
                                    cell.text.strip().replace("\n", " ") for cell in row.cells
                                ]
                                table_lines.append("| " + " | ".join(row_cells) + " |")

                            slide_lines.append("\n".join(table_lines))

                # 3. Extraer notas del orador / docente
                try:
                    if slide.has_notes_slide and slide.notes_slide:
                        notes_frame = slide.notes_slide.notes_text_frame
                        if notes_frame and notes_frame.text:
                            notes_text = notes_frame.text.strip()
                            # Filtrar notas triviales generadas por software de diapositivas
                            if notes_text and notes_text != slide_title:
                                slide_lines.append(f"\n> Notas del docente: {notes_text}")
                except Exception as notes_err:
                    logger.debug(f"Error menor al extraer notas de diapositiva {idx}: {notes_err}")

                slide_text = "\n\n".join(line for line in slide_lines if line.strip())
                if slide_text:
                    slides_content.append(slide_text)

            result = "\n\n---\n\n".join(slides_content).replace("\x00", "").strip()
            if not result:
                logger.warning(f"La presentación PPTX '{filename}' no contiene texto extraíble.")
                return f"# Presentación: {filename}\n\n(Presentación sin contenido textual estructurado)"

            return result
        except Exception as e:
            logger.error(f"Error al procesar archivo PPTX '{filename}': {e}", exc_info=True)
            raise ValueError(f"Fallo al extraer contenido del PPTX '{filename}': {e!s}")

    def _parse_with_stdlib(self, file_bytes: bytes, filename: str) -> str:
        """Fallback de extracción XML nativo cuando python-pptx no está instalado."""
        with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
            slide_files = sorted(
                [name for name in zf.namelist() if re.match(r"ppt/slides/slide\d+\.xml$", name)],
                key=lambda x: int(re.search(r"(\d+)", x).group(1)),  # type: ignore
            )
            slides_content = []
            for idx, slide_path in enumerate(slide_files, start=1):
                xml_data = zf.read(slide_path)
                root = ET.fromstring(xml_data)
                texts = [
                    elem.text.strip()
                    for elem in root.iter()
                    if elem.tag.endswith("}t") and elem.text and elem.text.strip()
                ]
                if texts:
                    slides_content.append(f"## Diapositiva {idx}\n\n" + "\n\n".join(texts))
            result = "\n\n---\n\n".join(slides_content).replace("\x00", "").strip()
            if not result:
                return f"# Presentación: {filename}\n\n(Presentación sin contenido textual estructurado)"
            return result
