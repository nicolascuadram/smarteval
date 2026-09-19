from abc import ABC, abstractmethod


class BaseParser(ABC):
    """
    Clase base abstracta para todos los extractores de contenido multimodal.
    Todos los parsers convierten el contenido binario a texto estructurado en Markdown.
    """

    @abstractmethod
    async def parse(self, file_bytes: bytes, filename: str, mime_type: str) -> str:
        """
        Extrae y estructura el contenido en formato Markdown.

        :param file_bytes: Bytes del archivo binario.
        :param filename: Nombre original del archivo.
        :param mime_type: Tipo MIME del archivo.
        :return: Cadena de texto en formato Markdown estructurado.
        """
        pass
