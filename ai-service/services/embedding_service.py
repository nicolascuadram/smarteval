import logging
from openai import AsyncOpenAI
from core.config import settings

logger = logging.getLogger(__name__)


class EmbeddingService:
    """
    Servicio para calcular embeddings vectoriales mediante OpenRouter (openai/text-embedding-3-small).
    Procesa las peticiones en lotes (batching) para optimizar la latencia y respetar los límites de la API.
    """

    def __init__(
        self,
        model: str = settings.DEFAULT_MODEL_EMBEDDING,
        batch_size: int = settings.EMBEDDING_BATCH_SIZE,
    ):
        self.model = model
        self.batch_size = batch_size

    async def generate_embeddings(self, texts: list[str]) -> list[list[float]]:
        """
        Genera embeddings vectoriales de 1536 dimensiones para una lista de textos.
        """
        if not texts:
            return []

        if not settings.OPENROUTER_API_KEY:
            raise ValueError(
                "OPENROUTER_API_KEY no está configurada. No se pueden computar embeddings."
            )

        client = AsyncOpenAI(
            base_url="https://openrouter.ai/api/v1",
            api_key=settings.OPENROUTER_API_KEY,
        )

        all_embeddings: list[list[float]] = []

        # Procesar en lotes controlados
        for i in range(0, len(texts), self.batch_size):
            batch = texts[i : i + self.batch_size]
            # Sanitizar strings (eliminar saltos de línea extremos si están vacíos)
            sanitized_batch = [t if t.strip() else " " for t in batch]

            logger.info(
                f"Computando embeddings para lote {i // self.batch_size + 1} "
                f"({len(sanitized_batch)} textos) con modelo {self.model}..."
            )

            response = await client.embeddings.create(
                model=self.model,
                input=sanitized_batch,
            )

            # Ordenar por índice de respuesta por seguridad
            sorted_data = sorted(response.data, key=lambda x: x.index)
            for item in sorted_data:
                all_embeddings.append(item.embedding)

        logger.info(f"Total de {len(all_embeddings)} embeddings generados exitosamente.")
        return all_embeddings


embedding_service = EmbeddingService()
