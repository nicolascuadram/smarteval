import logging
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
    Servicio de segmentación de texto jerárquico adaptado para Markdown académico.
    Divide el texto respetando los límites de secciones y enriquece cada fragmento con metadatos.
    """

    def __init__(
        self,
        chunk_size: int = settings.CHUNK_SIZE,
        chunk_overlap: int = settings.CHUNK_OVERLAP,
    ):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        self.splitter = RecursiveCharacterTextSplitter(
            chunk_size=self.chunk_size,
            chunk_overlap=self.chunk_overlap,
            separators=MARKDOWN_SEPARATORS,
            keep_separator=True,
        )

    def split_text(
        self,
        text: str,
        ref_evaluacion: str,
        ref_archivo: str,
        nombre_archivo: str,
        extra_metadata: dict[str, Any] | None = None,
    ) -> list[DocumentChunk]:
        """
        Segmenta el texto en chunks e inyecta la metadata contextual requerida por RAG.
        """
        if not text or not text.strip():
            return []

        raw_chunks = self.splitter.split_text(text)
        total_chunks = len(raw_chunks)
        chunks: list[DocumentChunk] = []

        base_meta = extra_metadata.copy() if extra_metadata else {}

        for idx, chunk_text in enumerate(raw_chunks):
            cleaned_chunk = chunk_text.strip()
            if not cleaned_chunk:
                continue

            metadata = {
                **base_meta,
                "ref_evaluacion": str(ref_evaluacion),
                "ref_archivo": str(ref_archivo),
                "nombre_archivo": nombre_archivo,
                "chunk_idx": idx,
                "total_chunks": total_chunks,
                "char_count": len(cleaned_chunk),
            }
            chunks.append(DocumentChunk(content=cleaned_chunk, metadata=metadata))

        logger.info(
            f"Archivo '{nombre_archivo}' ({len(text)} caracteres) segmentado en {len(chunks)} chunks."
        )
        return chunks


chunking_service = ChunkingService()
