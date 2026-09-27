import logging
import re
import uuid
from typing import Any
from langchain_text_splitters import RecursiveCharacterTextSplitter
from core.config import settings

logger = logging.getLogger(__name__)

MARKDOWN_SEPARATORS = [
    "\n## ",
    "\n### ",
    "\n#### ",
    "\n##### ",
    "\n\n",
    "\n",
    ". ",
    "; ",
    " ",
    "",
]

PAGE_REGEX = re.compile(r"##\s*P[aá]gina\s*(\d+)", re.IGNORECASE)
SECTION_REGEX = re.compile(r"#{1,4}\s*(.+?)(?:\n|$)", re.IGNORECASE)


class DocumentChunk:
    def __init__(self, content: str, metadata: dict[str, Any]):
        self.content = content
        self.metadata = metadata

    def to_dict(self) -> dict[str, Any]:
        return {
            "content": self.content,
            "metadata": self.metadata,
        }


class ChunkingService:
    """
    Servicio de segmentación de texto jerárquico adaptado para Markdown académico
    con arquitectura Small-to-Big (Parent Document Retriever).
    
    - Parent Chunks (1200-1600 caracteres): Unidades conceptuales completas para generación.
    - Child Chunks (250-350 caracteres): Sub-bloques densos con Breadcrumbs para vectorización.
    - Filtro Anti-Ruido (MIN_CHUNK_CHARS = 120): Fusión automática de micro-fragmentos huérfanos.
    """

    def __init__(
        self,
        chunk_size: int | None = None,
        chunk_overlap: int | None = None,
        parent_chunk_size: int = 1500,
        parent_chunk_overlap: int = 150,
        child_chunk_size: int = 350,
        child_chunk_overlap: int = 50,
        min_chunk_chars: int = 120,
    ):
        # Si se pasa un chunk_size explícito (ej. tests unitarios), adaptar dinámicamente
        if chunk_size is not None and chunk_size < 600:
            self.parent_chunk_size = chunk_size * 2
            self.child_chunk_size = chunk_size
            self.parent_chunk_overlap = chunk_overlap or 30
            self.child_chunk_overlap = chunk_overlap or 20
            self.min_chunk_chars = min(60, min_chunk_chars)
        else:
            self.parent_chunk_size = parent_chunk_size
            self.parent_chunk_overlap = parent_chunk_overlap
            self.child_chunk_size = child_chunk_size
            self.child_chunk_overlap = child_chunk_overlap
            self.min_chunk_chars = min_chunk_chars

        self.parent_splitter = RecursiveCharacterTextSplitter(
            chunk_size=self.parent_chunk_size,
            chunk_overlap=self.parent_chunk_overlap,
            separators=MARKDOWN_SEPARATORS,
            keep_separator=True,
        )

        self.child_splitter = RecursiveCharacterTextSplitter(
            chunk_size=self.child_chunk_size,
            chunk_overlap=self.child_chunk_overlap,
            separators=MARKDOWN_SEPARATORS,
            keep_separator=True,
        )

    def _merge_micro_chunks(self, raw_chunks: list[str]) -> list[str]:
        """Fusiona fragmentos menores a min_chunk_chars con fragmentos contiguos."""
        if not raw_chunks:
            return []

        merged: list[str] = []
        accumulator = ""

        for piece in raw_chunks:
            cleaned = piece.strip()
            if not cleaned:
                continue

            if not accumulator:
                accumulator = cleaned
            elif len(accumulator) < self.min_chunk_chars or len(cleaned) < self.min_chunk_chars:
                accumulator = f"{accumulator}\n\n{cleaned}"
            else:
                merged.append(accumulator)
                accumulator = cleaned

        if accumulator:
            if merged and len(accumulator) < self.min_chunk_chars:
                merged[-1] = f"{merged[-1]}\n\n{accumulator}"
            else:
                merged.append(accumulator)

        return merged

    def _extract_page_and_section(self, text: str) -> tuple[int | None, str | None]:
        """Extrae el número de página y el título de sección más relevante de un bloque de texto."""
        page_number = None
        section_title = None

        page_match = PAGE_REGEX.search(text)
        if page_match:
            try:
                page_number = int(page_match.group(1))
            except ValueError:
                pass

        section_match = SECTION_REGEX.search(text)
        if section_match:
            candidate = section_match.group(1).strip()
            # Evitar capturar 'Página X' como título de tema si hay otra sección
            if not candidate.lower().startswith("página"):
                section_title = candidate[:80]

        return page_number, section_title

    def split_text(
        self,
        text: str,
        ref_evaluacion: str,
        ref_archivo: str,
        nombre_archivo: str,
        extra_metadata: dict[str, Any] | None = None,
    ) -> list[DocumentChunk]:
        """
        Segmenta el texto en pares jerárquicos Small-to-Big (Parent/Child).
        
        Cada DocumentChunk generado contendrá:
        - content: Child chunk enriquecido con breadcrumbs (optimizado para búsqueda semántica/léxica).
        - metadata.parent_content: Parent chunk íntegro (1200-1600 caracteres) para el LLM.
        - metadata.parent_id: Identificador común de la sección padre para deduplicación.
        """
        if not text or not text.strip():
            return []

        base_meta = extra_metadata.copy() if extra_metadata else {}

        # 1. Segmentación de Parent Chunks
        raw_parents = self.parent_splitter.split_text(text)
        parent_chunks = self._merge_micro_chunks(raw_parents)
        if not parent_chunks:
            parent_chunks = [text.strip()]

        chunks: list[DocumentChunk] = []
        current_page: int | None = None

        for p_idx, parent_text in enumerate(parent_chunks):
            parent_id = str(uuid.uuid4())
            detected_page, section_title = self._extract_page_and_section(parent_text)
            if detected_page is not None:
                current_page = detected_page

            # 2. Segmentación de Child Chunks dentro del Parent
            if len(parent_text) <= self.child_chunk_size:
                child_pieces = [parent_text]
            else:
                raw_children = self.child_splitter.split_text(parent_text)
                child_pieces = self._merge_micro_chunks(raw_children)
                if not child_pieces:
                    child_pieces = [parent_text]

            # 3. Enriquecimiento con Breadcrumbs y Metadatos
            for c_idx, child_raw in enumerate(child_pieces):
                clean_child = child_raw.strip()
                if not clean_child:
                    continue

                breadcrumb_parts = [f"Doc: {nombre_archivo}"]
                if current_page is not None:
                    breadcrumb_parts.append(f"Pág: {current_page}")
                if section_title:
                    breadcrumb_parts.append(f"Tema: {section_title}")

                breadcrumb_tag = f"[{' | '.join(breadcrumb_parts)}]\n"
                child_content = f"{breadcrumb_tag}{clean_child}"

                metadata = {
                    **base_meta,
                    "ref_evaluacion": str(ref_evaluacion),
                    "ref_archivo": str(ref_archivo),
                    "nombre_archivo": nombre_archivo,
                    "parent_id": parent_id,
                    "parent_content": parent_text,
                    "page_number": current_page,
                    "section_title": section_title,
                    "parent_idx": p_idx,
                    "child_idx": c_idx,
                    "chunk_idx": len(chunks),
                    "char_count": len(child_content),
                    "parent_char_count": len(parent_text),
                }

                chunks.append(DocumentChunk(content=child_content, metadata=metadata))

        total_chunks = len(chunks)
        for chunk in chunks:
            chunk.metadata["total_chunks"] = total_chunks

        logger.info(
            f"Archivo '{nombre_archivo}' ({len(text)} chars) segmentado en {len(parent_chunks)} Parent Chunks "
            f"y {total_chunks} Child Chunks Small-to-Big con filtro anti-ruido."
        )
        return chunks


chunking_service = ChunkingService()
