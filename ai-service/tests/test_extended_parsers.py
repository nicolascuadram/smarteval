import io
import pytest
import openpyxl
import pptx

from services.parsers.factory import ParserFactory
from services.parsers.pptx_parser import PptxParser
from services.parsers.xlsx_parser import XlsxParser
from services.parsers.text_parser import TextParser


@pytest.mark.asyncio
async def test_pptx_parser_extracts_slides_tables_and_notes():
    # 1. Crear una presentación de prueba en memoria
    prs = pptx.Presentation()
    slide_layout = prs.slide_layouts[1]
    slide = prs.slides.add_slide(slide_layout)

    # Título
    slide.shapes.title.text = "Introducción a Algoritmos"

    # Cuerpo / Texto
    tf = slide.shapes.placeholders[1].text_frame
    tf.text = "Concepto principal de complejidad temporal."
    p2 = tf.add_paragraph()
    p2.text = "Notación Big-O y casos límite."

    # Tabla
    rows, cols = 2, 2
    left = top = width = height = pptx.util.Inches(2.0)
    table_shape = slide.shapes.add_table(rows, cols, left, top, width, height)
    table = table_shape.table
    table.cell(0, 0).text = "Algoritmo"
    table.cell(0, 1).text = "Complejidad"
    table.cell(1, 0).text = "MergeSort"
    table.cell(1, 1).text = "O(n log n)"

    # Notas del docente
    notes_slide = slide.notes_slide
    notes_slide.notes_text_frame.text = "Explicar detenidamente el teorema maestro en pizarra."

    buf = io.BytesIO()
    prs.save(buf)
    file_bytes = buf.getvalue()

    # 2. Parsear con PptxParser
    parser = PptxParser()
    result = await parser.parse(file_bytes, "algoritmos.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation")

    # 3. Verificaciones
    assert "## Diapositiva 1: Introducción a Algoritmos" in result
    assert "Concepto principal de complejidad temporal." in result
    assert "Notación Big-O y casos límite." in result
    assert "| Algoritmo | Complejidad |" in result
    assert "| MergeSort | O(n log n) |" in result
    assert "> Notas del docente: Explicar detenidamente el teorema maestro en pizarra." in result


@pytest.mark.asyncio
async def test_xlsx_parser_extracts_sheets_and_tables():
    # 1. Crear un workbook Excel en memoria
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Notas Evaluacion"

    ws.append(["RUT", "Estudiante", "Nota 1", "Nota 2"])
    ws.append(["12345678-9", "Juan Perez", "5.5", "6.0"])
    ws.append(["98765432-1", "Maria Soto", "6.8", "7.0"])

    buf = io.BytesIO()
    wb.save(buf)
    file_bytes = buf.getvalue()

    # 2. Parsear con XlsxParser
    parser = XlsxParser()
    result = await parser.parse(file_bytes, "calificaciones.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

    # 3. Verificaciones
    assert "## Hoja: Notas Evaluacion" in result
    assert "| RUT | Estudiante | Nota 1 | Nota 2 |" in result
    assert "| 12345678-9 | Juan Perez | 5.5 | 6.0 |" in result
    assert "| 98765432-1 | Maria Soto | 6.8 | 7.0 |" in result


@pytest.mark.asyncio
async def test_text_parser_handles_source_code():
    code_content = b"""def busqueda_binaria(arr, x):
    low = 0
    high = len(arr) - 1
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == x:
            return mid
        elif arr[mid] < x:
            low = mid + 1
        else:
            high = mid - 1
    return -1
"""
    parser = TextParser()
    result = await parser.parse(code_content, "busqueda.py", "text/x-python")
    assert "def busqueda_binaria(arr, x):" in result
    assert "# Documento: busqueda.py" in result


def test_parser_factory_routes_supported_formats():
    # PPTX
    p1 = ParserFactory.get_parser("application/vnd.openxmlformats-officedocument.presentationml.presentation", "clase.pptx")
    assert isinstance(p1, PptxParser)

    # XLSX
    p2 = ParserFactory.get_parser("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "datos.xlsx")
    assert isinstance(p2, XlsxParser)

    # Código Python
    p3 = ParserFactory.get_parser("text/x-python", "algoritmo.py")
    assert isinstance(p3, TextParser)

    # Código TypeScript
    p4 = ParserFactory.get_parser("application/typescript", "service.ts")
    assert isinstance(p4, TextParser)

    # SQL
    p5 = ParserFactory.get_parser("application/sql", "schema.sql")
    assert isinstance(p5, TextParser)


def test_parser_factory_rejects_non_indexable_binaries():
    # Audio
    with pytest.raises(ValueError, match="Formato de archivo no soportado para indexación RAG"):
        ParserFactory.get_parser("audio/mpeg", "clase_grabada.mp3")

    # Video
    with pytest.raises(ValueError, match="Formato de archivo no soportado para indexación RAG"):
        ParserFactory.get_parser("video/mp4", "presentacion.mp4")

    # Comprimido ZIP
    with pytest.raises(ValueError, match="Formato de archivo no soportado para indexación RAG"):
        ParserFactory.get_parser("application/zip", "recursos.zip")

    # Ejecutable EXE
    with pytest.raises(ValueError, match="Formato de archivo no soportado para indexación RAG"):
        ParserFactory.get_parser("application/x-msdownload", "instalador.exe")
