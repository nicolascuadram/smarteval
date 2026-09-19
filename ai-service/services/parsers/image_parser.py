import base64
import logging
from openai import AsyncOpenAI
from core.config import settings
from services.parsers.base import BaseParser

logger = logging.getLogger(__name__)

VLM_EXTRACTION_PROMPT = (
    "Eres un asistente pedagógico de IA experto en análisis de material académico y de evaluación universitaria.\n"
    "Analiza minuciosamente esta imagen que forma parte del contexto de una evaluación.\n"
    "Describe de manera exhaustiva y estructurada en formato Markdown:\n"
    "1. Tipo de contenido visual (ej. diagrama de arquitectura, circuito, gráfico estadístico, fórmula matemática, captura de código o enunciado).\n"
    "2. Transcripción literal de cualquier texto, código, número, etiqueta o fórmula visible en la imagen.\n"
    "3. Explicación detallada de las relaciones, flujos, componentes o variables representadas en el esquema.\n"
    "Tu objetivo es que un docente o un modelo de lenguaje posterior pueda comprender y generar preguntas de examen "
    "basándose únicamente en tu transcripción sin ver la imagen original."
)


class ImageParser(BaseParser):
    """
    Extractor visual para imágenes (PNG, JPEG, WebP) mediante VLM (Vision-Language Model).
    Invoca OpenRouter utilizando el modelo multimodal Gemini 2.5 Flash.
    """

    async def parse(self, file_bytes: bytes, filename: str, mime_type: str) -> str:
        if not settings.OPENROUTER_API_KEY:
            logger.warning(
                "OPENROUTER_API_KEY no está configurada. No se puede invocar el VLM para la imagen."
            )
            return (
                f"## Imagen: {filename}\n\n"
                f"[Aviso: No se pudo realizar la transcripción visual VLM porque OPENROUTER_API_KEY no está configurada]."
            )

        try:
            b64_image = base64.b64encode(file_bytes).decode("utf-8")
            image_url = f"data:{mime_type};base64,{b64_image}"

            client = AsyncOpenAI(
                base_url="https://openrouter.ai/api/v1",
                api_key=settings.OPENROUTER_API_KEY,
            )

            response = await client.chat.completions.create(
                model=settings.DEFAULT_MODEL_LLM,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": VLM_EXTRACTION_PROMPT},
                            {
                                "type": "image_url",
                                "image_url": {"url": image_url},
                            },
                        ],
                    }
                ],
                temperature=0.2,
                max_tokens=2000,
            )

            extracted_description = response.choices[0].message.content or ""
            return (
                f"## Transcripción Visual Pedagógica (VLM): {filename}\n\n"
                f"{extracted_description.strip()}"
            )
        except Exception as e:
            logger.error(
                f"Error al procesar imagen '{filename}' con modelo VLM: {e}",
                exc_info=True,
            )
            raise ValueError(
                f"Fallo en la extracción visual VLM de la imagen '{filename}': {str(e)}"
            )
