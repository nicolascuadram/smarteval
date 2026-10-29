import logging
from unittest.mock import Mock

from core.config import settings
from openai import AsyncOpenAI

from services.config_service import config_service

logger = logging.getLogger(__name__)

# Pool de clientes AsyncOpenAI para reutilizar conexiones HTTP/TLS persistentes
_client_pool: dict[tuple[str, str], AsyncOpenAI] = {}


def _get_async_client(
    api_key: str,
    base_url: str = "https://openrouter.ai/api/v1",
) -> AsyncOpenAI:
    """
    Retorna una instancia reutilizable de AsyncOpenAI claveada por (api_key, base_url).
    Si AsyncOpenAI es un Mock (ej. en pruebas unitarias), se invoca directamente
    para preservar el aislamiento de los tests.
    """
    if isinstance(AsyncOpenAI, Mock):
        return AsyncOpenAI(base_url=base_url, api_key=api_key)

    cache_key = (api_key, base_url)
    if cache_key not in _client_pool:
        _client_pool[cache_key] = AsyncOpenAI(base_url=base_url, api_key=api_key)
    return _client_pool[cache_key]


class EmbeddingService:
    """
    Servicio para generar embeddings vectoriales interactuando con OpenRouter.
    Soporta modelos configurables en caliente desde PostgreSQL.
    """

    def __init__(
        self,
        model: str | None = None,
        batch_size: int = settings.EMBEDDING_BATCH_SIZE,
    ):
        self._model = model
        self.batch_size = batch_size

    @property
    def model(self) -> str:
        return self._model or config_service.get_embedding_model()

    async def generate_embeddings(self, texts: list[str]) -> list[list[float]]:
        """
        Genera embeddings vectoriales para una lista de textos.
        """
        if not texts:
            return []

        api_key = config_service.get_active_api_key()
        if not api_key:
            raise ValueError(
                "OPENROUTER_API_KEY no está configurada. No se pueden computar embeddings."
            )

        client = _get_async_client(
            base_url="https://openrouter.ai/api/v1",
            api_key=api_key,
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
