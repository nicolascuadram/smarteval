import base64
import logging
from openai import AsyncOpenAI
from core.config import settings
from services.config_service import config_service
from services.parsers.base import BaseParser

logger = logging.getLogger(__name__)

VLM_EXTRACTION_PROMPT = """Analiza detalladamente esta imagen proveniente de material pedagógico para una evaluación docente.
Extrae y describe rigurosamente todo su contenido en formato Markdown:
1. Si contiene texto, transcríbelo textualmente.
2. Si es un diagrama, esquema, plano o circuito, describe su arquitectura, componentes, conexiones y significado conceptual.
3. Si es un gráfico estadístico o tabla, detalla los ejes, variables, valores clave y tendencias principales.
4. Si contiene fórmulas matemáticas o químicas, transcríbelas utilizando sintaxis LaTeX delimitada por $.
Entrega una síntesis clara y exhaustiva pensada para alimentar un sistema RAG educativo. No inventes información no presente en la imagen."""


class ImageParser(BaseParser):
    """
    Extractor visual para imágenes (PNG, JPEG, WebP) mediante VLM (Vision-Language Model).
    Invoca OpenRouter utilizando el modelo multimodal configurado (ej. Gemini 2.5 Flash o Ling 3.0 Flash VL).
    """

    async def parse(self, file_bytes: bytes, filename: str, mime_type: str) -> str:
        api_key = config_service.get_active_api_key()
        vlm_model = config_service.get_vlm_model()

        if not api_key:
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
                api_key=api_key,
            )

            response = await client.chat.completions.create(
                model=vlm_model,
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
