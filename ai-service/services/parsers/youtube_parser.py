import re
import logging
from youtube_transcript_api import YouTubeTranscriptApi
from services.parsers.base import BaseParser

logger = logging.getLogger(__name__)

YOUTUBE_REGEX = re.compile(
    r"(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})"
)


class YouTubeParser(BaseParser):
    """
    Extractor de transcripciones para videos de YouTube a través de su API pública de subtítulos.
    Permite procesar enlaces de videos docentes o material audiovisual de referencia.
    """

    @staticmethod
    def extract_video_id(url_or_text: str) -> str | None:
        match = YOUTUBE_REGEX.search(url_or_text)
        return match.group(1) if match else None

    async def parse(self, file_bytes: bytes, filename: str, mime_type: str) -> str:
        try:
            content_str = file_bytes.decode("utf-8", errors="ignore").strip()
            video_id = self.extract_video_id(content_str) or self.extract_video_id(filename)

            if not video_id:
                raise ValueError(
                    f"No se pudo detectar un identificador de video de YouTube válido en '{filename}' o su contenido."
                )

            logger.info(f"Descargando subtítulos de YouTube para video ID: {video_id}")
            # Intentar obtener subtítulos en español o inglés
            try:
                # YouTubeTranscriptApi v1.2+ supports get_transcript directly
                transcript_list = YouTubeTranscriptApi.get_transcript(
                    video_id, languages=["es", "en", "es-419"]
                )
            except Exception as e_lang:
                logger.warning(
                    f"Subtítulos en español/inglés no disponibles para video {video_id}: {e_lang}. "
                    "Intentando obtener cualquier lista de transcripciones disponibles..."
                )
                transcript_list_obj = YouTubeTranscriptApi.list_transcripts(video_id)
                first_transcript = next(iter(transcript_list_obj))
                transcript_list = first_transcript.fetch()

            formatted_paragraphs = []
            current_minute = -1
            buffer = []

            for entry in transcript_list:
                start_sec = entry.get("start", 0)
                minute = int(start_sec // 60)
                text = entry.get("text", "").strip()

                if minute != current_minute:
                    if buffer:
                        timestamp_str = f"{current_minute // 60:02d}:{current_minute % 60:02d}"
                        formatted_paragraphs.append(
                            f"**[{timestamp_str}]** " + " ".join(buffer)
                        )
                        buffer = []
                    current_minute = minute

                if text:
                    buffer.append(text)

            if buffer:
                timestamp_str = f"{current_minute // 60:02d}:{current_minute % 60:02d}"
                formatted_paragraphs.append(
                    f"**[{timestamp_str}]** " + " ".join(buffer)
                )

            body = "\n\n".join(formatted_paragraphs)
            return f"# Transcripción de Video YouTube ({video_id})\n\n{body}"

        except Exception as e:
            logger.error(
                f"Error al obtener subtítulos de YouTube para '{filename}': {e}",
                exc_info=True,
            )
            raise ValueError(
                f"Fallo al obtener transcripción de YouTube para '{filename}': {str(e)}"
            )
