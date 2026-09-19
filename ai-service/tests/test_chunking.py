from services.chunking_service import ChunkingService


def test_chunking_service_splits_and_enriches_metadata():
    service = ChunkingService(chunk_size=150, chunk_overlap=30)
    sample_text = (
        "## Sección 1: Introducción a Sistemas Distribuidos\n\n"
        "Un sistema distribuido es una colección de computadoras independientes que "
        "aparecen ante los usuarios del sistema como una única computadora coherente.\n\n"
        "## Sección 2: Modelos de Consistencia\n\n"
        "La consistencia secuencial y la consistencia eventual representan diferentes "
        "compromisos entre disponibilidad y coherencia bajo particiones de red."
    )

    eval_id = "11111111-1111-1111-1111-111111111111"
    file_id = "22222222-2222-2222-2222-222222222222"
    filename = "sistemas_distribuidos.md"

    chunks = service.split_text(
        text=sample_text,
        ref_evaluacion=eval_id,
        ref_archivo=file_id,
        nombre_archivo=filename,
    )

    assert len(chunks) >= 2
    for i, chunk in enumerate(chunks):
        assert chunk.content
        assert chunk.metadata["ref_evaluacion"] == eval_id
        assert chunk.metadata["ref_archivo"] == file_id
        assert chunk.metadata["nombre_archivo"] == filename
        assert chunk.metadata["chunk_idx"] == i
        assert chunk.metadata["total_chunks"] == len(chunks)
        assert chunk.metadata["char_count"] == len(chunk.content)


def test_chunking_service_empty_text():
    service = ChunkingService()
    chunks = service.split_text("", "eval_1", "file_1", "test.txt")
    assert chunks == []
