import io
import logging
import defusedxml.ElementTree as ET
import zipfile

try:
    import openpyxl
except ImportError:
    openpyxl = None  # type: ignore

from services.parsers.base import BaseParser

logger = logging.getLogger(__name__)


class XlsxParser(BaseParser):
    """
    Extractor de texto estructurado para hojas de cálculo Microsoft Excel (.xlsx).
    Recorre las hojas de trabajo activas y convierte filas con datos en tablas Markdown legibles.
    """

    async def parse(self, file_bytes: bytes, filename: str, mime_type: str) -> str:
        try:
            if openpyxl is None:
                return self._parse_with_stdlib(file_bytes, filename)

            wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True, read_only=True)
            sheets_content = []

            for sheet_name in wb.sheetnames:
                ws = wb[sheet_name]
                rows = list(ws.iter_rows(values_only=True))

                # Filtrar filas vacías (todas las celdas None o espacios)
                non_empty_rows = []
                for row in rows:
                    if any(cell is not None and str(cell).strip() != "" for cell in row):
                        non_empty_rows.append(row)

                if not non_empty_rows:
                    continue

                # Normalizar ancho de columnas según el largo máximo de las filas con datos
                max_cols = max(len(row) for row in non_empty_rows)
                # Recortar columnas finales completamente vacías
                col_has_data = [False] * max_cols
                for row in non_empty_rows:
                    for c_idx in range(len(row)):
                        val = row[c_idx]
                        if val is not None and str(val).strip() != "":
                            col_has_data[c_idx] = True

                valid_col_indices = [idx for idx, has_data in enumerate(col_has_data) if has_data]
                if not valid_col_indices:
                    continue

                min_col = valid_col_indices[0]
                max_col = valid_col_indices[-1] + 1

                sheet_lines = [f"## Hoja: {sheet_name}"]

                # Encabezado (primera fila no vacía)
                header_row = non_empty_rows[0]
                header_cells = [
                    str(header_row[c_idx]).strip().replace("\n", " ")
                    if c_idx < len(header_row) and header_row[c_idx] is not None
                    else f"Columna {c_idx + 1}"
                    for c_idx in range(min_col, max_col)
                ]
                # Si las celdas del header están vacías, asignar nombres de columna
                header_cells = [
                    cell if cell else f"Columna {idx + 1}" for idx, cell in enumerate(header_cells)
                ]

                sheet_lines.append("| " + " | ".join(header_cells) + " |")
                sheet_lines.append("| " + " | ".join(["---"] * len(header_cells)) + " |")

                # Filas de datos
                for row in non_empty_rows[1:]:
                    row_cells = [
                        str(row[c_idx]).strip().replace("\n", " ")
                        if c_idx < len(row) and row[c_idx] is not None
                        else ""
                        for c_idx in range(min_col, max_col)
                    ]
                    sheet_lines.append("| " + " | ".join(row_cells) + " |")

                sheets_content.append("\n".join(sheet_lines))

            result = "\n\n---\n\n".join(sheets_content).replace("\x00", "").strip()
            if not result:
                logger.warning(f"La hoja de cálculo XLSX '{filename}' no contiene datos tabulares.")
                return f"# Hoja de Cálculo: {filename}\n\n(Hoja de cálculo sin celdas de datos)"

            return result
        except Exception as e:
            logger.error(f"Error al procesar archivo XLSX '{filename}': {e}", exc_info=True)
            raise ValueError(f"Fallo al extraer contenido del XLSX '{filename}': {e!s}")

    def _parse_with_stdlib(self, file_bytes: bytes, filename: str) -> str:
        """Fallback de extracción XML nativo cuando openpyxl no está instalado."""
        with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
            shared_strings: list[str] = []
            if "xl/sharedStrings.xml" in zf.namelist():
                ss_root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
                for si in ss_root.iter():
                    if si.tag.endswith("}si"):
                        t_vals = [
                            t.text or ""
                            for t in si.iter()
                            if t.tag.endswith("}t")
                        ]
                        shared_strings.append("".join(t_vals))

            sheet_files = sorted(
                [name for name in zf.namelist() if name.startswith("xl/worksheets/sheet") and name.endswith(".xml")]
            )
            sheets_content = []
            for idx, sheet_path in enumerate(sheet_files, start=1):
                root = ET.fromstring(zf.read(sheet_path))
                rows_data = []
                for row_elem in root.iter():
                    if not row_elem.tag.endswith("}row"):
                        continue
                    row_vals = []
                    for c_elem in row_elem:
                        if not c_elem.tag.endswith("}c"):
                            continue
                        c_type = c_elem.attrib.get("t", "")
                        val_text = ""
                        for child in c_elem:
                            if child.tag.endswith("}v") and child.text is not None:
                                if c_type == "s" and child.text.isdigit():
                                    s_idx = int(child.text)
                                    val_text = shared_strings[s_idx] if s_idx < len(shared_strings) else child.text
                                else:
                                    val_text = child.text
                            elif child.tag.endswith("}is"):
                                val_text = "".join(t.text or "" for t in child.iter() if t.tag.endswith("}t"))
                        row_vals.append(val_text.strip().replace("\n", " "))
                    if any(v for v in row_vals):
                        rows_data.append(row_vals)
                if rows_data:
                    lines = [
                        f"## Hoja {idx}",
                        "| " + " | ".join(rows_data[0]) + " |",
                        "| " + " | ".join(["---"] * len(rows_data[0])) + " |",
                    ]
                    for r in rows_data[1:]:
                        lines.append("| " + " | ".join(r) + " |")
                    sheets_content.append("\n".join(lines))

            result = "\n\n---\n\n".join(sheets_content).replace("\x00", "").strip()
            if not result:
                return f"# Hoja de Cálculo: {filename}\n\n(Hoja de cálculo sin celdas de datos)"
            return result
