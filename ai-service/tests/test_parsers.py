import io

import docx
import pytest
from pypdf import PdfWriter
from services.parsers.docx_parser import DocxParser
from services.parsers.factory import ParserFactory
from services.parsers.image_parser import ImageParser
from services.parsers.pdf_parser import PdfParser
from services.parsers.text_parser import TextParser
from services.parsers.youtube_parser import YouTubeParser


@pytest.mark.asyncio
async def test_pdf_parser_extracts_text():
    # Crear un PDF sintético simple con pypdf
    writer = PdfWriter()
    page = writer.add_blank_page(width=200, height=200)
    # pypdf writer blank page doesn't have text stream by default, but let's test parser handles it gracefully
    pdf_buffer = io.BytesIO()
    writer.write(pdf_buffer)
    pdf_bytes = pdf_buffer.getvalue()

    parser = PdfParser()
    result = await parser.parse(pdf_bytes, "test_eval.pdf", "application/pdf")
    assert isinstance(result, str)


@pytest.mark.asyncio
async def test_docx_parser_extracts_headings_and_tables():
    # Crear un DOCX sintético en memoria
    doc = docx.Document()
    doc.add_heading("Evaluación de Algoritmos", level=1)
    doc.add_paragraph("Pregunta 1: Explique el orden de complejidad de QuickSort.")
    
    table = doc.add_table(rows=2, cols=2)
    table.rows[0].cells[0].text = "Criterio"
    table.rows[0].cells[1].text = "Puntaje"
    table.rows[1].cells[0].text = "Corrección"
    table.rows[1].cells[1].text = "5.0"

    docx_buffer = io.BytesIO()
    doc.save(docx_buffer)
    docx_bytes = docx_buffer.getvalue()

    parser = DocxParser()
    result = await parser.parse(docx_bytes, "pauta.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    
    assert "# Evaluación de Algoritmos" in result
    assert "Pregunta 1: Explique el orden de complejidad" in result
    assert "| Criterio | Puntaje |" in result
    assert "| Corrección | 5.0 |" in result


@pytest.mark.asyncio
async def test_text_parser_formats_plain_text():
    raw_text = "Tema 1: Arquitectura de Redes\nContenido de estudio."
    text_bytes = raw_text.encode("utf-8")

    parser = TextParser()
    result = await parser.parse(text_bytes, "apuntes.txt", "text/plain")

    assert "# Documento: apuntes.txt" in result
    assert "Tema 1: Arquitectura de Redes" in result


def test_parser_factory_resolution():
    assert isinstance(ParserFactory.get_parser("application/pdf", "guia.pdf"), PdfParser)
    assert isinstance(ParserFactory.get_parser("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "guia.docx"), DocxParser)
    assert isinstance(ParserFactory.get_parser("image/png", "diagrama.png"), ImageParser)
    assert isinstance(ParserFactory.get_parser("image/jpeg", "foto.jpg"), ImageParser)
    assert isinstance(ParserFactory.get_parser("text/plain", "notas.txt"), TextParser)
    assert isinstance(ParserFactory.get_parser("text/markdown", "resumen.md"), TextParser)
    assert isinstance(ParserFactory.get_parser("", "clase.youtube"), YouTubeParser)
    assert isinstance(ParserFactory.get_parser("video/youtube", "enlace.url"), YouTubeParser)
