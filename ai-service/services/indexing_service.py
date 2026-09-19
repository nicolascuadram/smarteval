import logging
from typing import Any
from core.supabase_client import get_supabase_client
from services.storage_service import storage_service
from services.parsers.factory import ParserFactory
from services.chunking_service import chunking_service
from services.embedding_service import embedding_service

logger = logging.getLogger(__name__)


class IndexingService:
    """
    Orquestador del pipeline asíncrono de indexación documental en pgvector.
    Coordina la descarga, extracción multimodal, segmentación, computación de embeddings
    y persistencia en tabla_vector, gestionando las transiciones de estado en tabla_archivo.
    """

    async def index_file(self, archivo_id: str, ref_evaluacion: str) -> None:
        """
        Ejecuta el ciclo de vida completo de indexación para un archivo específico.
        Diseñado para ser ejecutado en segundo plano (BackgroundTasks).
        """
        supabase = get_supabase_client()
        logger.info(
            f"Iniciando tarea de indexación para archivo '{archivo_id}' (evaluación '{ref_evaluacion}')."
        )

        try:
            # 1. Marcar estado como PROCESSING
            supabase.table("tabla_archivo").update(
                {"estado_indexacion": "PROCESSING"}
            ).eq("id", archivo_id).execute()

            # 2. Consultar metadatos del archivo en la base de datos
            file_query = (
                supabase.table("tabla_archivo")
                .select("id, nombre, storage_path, tipo_mime, ref_evaluacion")
                .eq("id", archivo_id)
                .maybe_single()
                .execute()
            )

            if not file_query or not file_query.data:
                raise ValueError(
                    f"No se encontró el registro del archivo '{archivo_id}' en tabla_archivo."
                )

            file_data = file_query.data

            storage_path = file_data.get("storage_path")
            nombre = file_data.get("nombre") or "archivo_sin_nombre"
            tipo_mime = file_data.get("tipo_mime") or ""

            if not storage_path:
                raise ValueError(
                    f"El archivo '{archivo_id}' no tiene una ruta de almacenamiento ('storage_path') válida."
                )

            # 3. Descargar el archivo binario desde Supabase Storage
            logger.info(f"Descargando binario desde '{storage_path}'...")
            file_bytes = storage_service.download_file(storage_path)

            # 4. Seleccionar el extractor multimodal y extraer contenido
            parser = ParserFactory.get_parser(mime_type=tipo_mime, filename=nombre)
            logger.info(f"Extrayendo contenido con parser: {parser.__class__.__name__}...")
            extracted_text = await parser.parse(
                file_bytes=file_bytes, filename=nombre, mime_type=tipo_mime
            )

            if not extracted_text or len(extracted_text.strip()) < 10:
                logger.warning(
                    f"El archivo '{nombre}' no generó suficiente contenido de texto para indexar."
                )
                # Si no hay texto, dejamos como SUCCESS pero con 0 vectores
                supabase.table("tabla_archivo").update(
                    {"estado_indexacion": "SUCCESS"}
                ).eq("id", archivo_id).execute()
                return

            # 5. Segmentación de texto en chunks con metadatos contextuales
            chunks = chunking_service.split_text(
                text=extracted_text,
                ref_evaluacion=ref_evaluacion,
                ref_archivo=archivo_id,
                nombre_archivo=nombre,
            )

            if not chunks:
                logger.warning(f"No se produjeron chunks para el archivo '{nombre}'.")
                supabase.table("tabla_archivo").update(
                    {"estado_indexacion": "SUCCESS"}
                ).eq("id", archivo_id).execute()
                return

            # 6. Generar embeddings vectoriales con OpenRouter
            chunk_texts = [c.content for c in chunks]
            embeddings = await embedding_service.generate_embeddings(chunk_texts)

            if len(embeddings) != len(chunks):
                raise ValueError(
                    f"Discrepancia en embeddings: se esperaban {len(chunks)}, pero se generaron {len(embeddings)}."
                )

            # 7. Limpiar vectores previos del archivo para asegurar idempotencia
            logger.info(f"Purgando vectores previos del archivo '{archivo_id}'...")
            supabase.table("tabla_vector").delete().eq("ref_archivo", archivo_id).execute()

            # 8. Inserción de vectores en tabla_vector (en lotes de 50)
            records = [
                {
                    "ref_archivo": archivo_id,
                    "content": chunk.content,
                    "embedding": emb,
                    "metadata": chunk.metadata,
                }
                for chunk, emb in zip(chunks, embeddings)
            ]

            batch_size = 50
            for i in range(0, len(records), batch_size):
                batch = records[i : i + batch_size]
                supabase.table("tabla_vector").insert(batch).execute()

            # 9. Actualizar estado a SUCCESS
            supabase.table("tabla_archivo").update(
                {"estado_indexacion": "SUCCESS"}
            ).eq("id", archivo_id).execute()

            logger.info(
                f"Indexación exitosa de '{nombre}' ({archivo_id}): {len(records)} vectores insertados."
            )

        except Exception as e:
            logger.error(
                f"Error crítico en pipeline de indexación para archivo '{archivo_id}': {e}",
                exc_info=True,
            )
            try:
                supabase.table("tabla_archivo").update(
                    {"estado_indexacion": "FAILED"}
                ).eq("id", archivo_id).execute()
            except Exception as e_upd:
                logger.error(
                    f"Fallo secundario al marcar estado FAILED para '{archivo_id}': {e_upd}"
                )

    async def delete_index(self, archivo_id: str) -> dict[str, Any]:
        """
        Elimina los vectores asociados a un archivo y reinicia su estado a NOT_INDEXED.
        """
        supabase = get_supabase_client()
        logger.info(f"Eliminando vectores de tabla_vector para archivo '{archivo_id}'...")

        # 1. Purgar vectores
        supabase.table("tabla_vector").delete().eq("ref_archivo", archivo_id).execute()

        # 2. Actualizar estado de indexación en tabla_archivo
        supabase.table("tabla_archivo").update(
            {"estado_indexacion": "NOT_INDEXED"}
        ).eq("id", archivo_id).execute()

        return {
            "status": "unindexed",
            "message": "Vectores eliminados y estado reiniciado a NOT_INDEXED.",
            "archivo_id": archivo_id,
        }

    async def get_status(self, archivo_id: str) -> dict[str, Any]:
        """
        Obtiene el estado de indexación actual y el conteo de vectores en tabla_vector.
        """
        supabase = get_supabase_client()

        file_res = (
            supabase.table("tabla_archivo")
            .select("id, nombre, estado_indexacion, es_contexto_ia")
            .eq("id", archivo_id)
            .maybe_single()
            .execute()
        )

        if not file_res or not file_res.data:
            raise ValueError(f"No existe el archivo con id '{archivo_id}'.")

        # Conteo de vectores asociados
        vec_res = (
            supabase.table("tabla_vector")
            .select("id", count="exact")
            .eq("ref_archivo", archivo_id)
            .execute()
        )

        return {
            "archivo_id": archivo_id,
            "nombre": file_res.data.get("nombre"),
            "estado_indexacion": file_res.data.get("estado_indexacion"),
            "es_contexto_ia": file_res.data.get("es_contexto_ia"),
            "chunks_count": vec_res.count if vec_res.count is not None else len(vec_res.data or []),
        }


indexing_service = IndexingService()
