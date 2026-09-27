import logging
import re
from typing import Any, Dict, Optional

logger = logging.getLogger(__name__)

# Palabras o frases típicamente procedurales/cuantitativas que no aportan concepto de dominio
PROCEDURAL_TERMS = [
    r"\bcrea(r)?\b",
    r"\bgenera(r)?\b",
    r"\bhaz\b",
    r"\bhacer\b",
    r"\bredacta(r)?\b",
    r"\belabora(r)?\b",
    r"\bpreguntas?\b",
    r"\bitems?\b",
    r"\bincisos?\b",
    r"\bejercicios?\b",
    r"\bproblemas?\b",
    r"\bexamen\b",
    r"\bprueba\b",
    r"\bcontrol\b",
    r"\btest\b",
    r"\bevaluaci[oó]n\b",
    r"\bopci[oó]n m[uú]ltiple\b",
    r"\bselecci[oó]n m[uú]ltiple\b",
    r"\balternativas?\b",
    r"\bdesarrollo\b",
    r"\br[uú]brica\b",
    r"\bpauta\b",
    r"\bcon\b",
    r"\bde\b",
    r"\bdel\b",
    r"\bpara\b",
    r"\buna?\b",
    r"\bunos?\b",
    r"\bunas?\b",
    r"\d+\s*(preguntas?|items?|ejercicios?|puntos?)?",
]

PROCEDURAL_REGEX = re.compile("|".join(PROCEDURAL_TERMS), re.IGNORECASE)


class QueryTransformer:
    """
    Servicio de transformación semántica de consultas para RAG (Eje 1).
    
    Resuelve el problema de Semantic Mismatch detectando órdenes procedurales/cuantitativas
    (ej. 'Crea 6 preguntas') o prompts vacíos, y sintetizando consultas ricas basadas
    en el dominio de la asignatura y la evaluación.
    """

    def is_procedural_or_empty(self, raw_prompt: str) -> bool:
        """Determina si la consulta no contiene términos sustantivos de dominio."""
        if not raw_prompt or not raw_prompt.strip():
            return True

        text = raw_prompt.strip()
        if len(text) < 8:
            return True

        # Limpiar números y términos procedurales
        stripped = PROCEDURAL_REGEX.sub(" ", text)
        cleaned_words = [w for w in stripped.split() if len(w) > 2]

        # Si tras quitar verbos procedurales y números no quedan palabras temáticas sustanciales
        return len(cleaned_words) == 0

    def extract_domain_topics(self, raw_prompt: str) -> list[str]:
        """Extrae términos sustantivos de la consulta eliminando el ruido procedural."""
        if not raw_prompt:
            return []
        stripped = PROCEDURAL_REGEX.sub(" ", raw_prompt)
        words = [w.strip() for w in stripped.split() if len(w.strip()) > 3]
        return words

    def transform_query(
        self,
        raw_prompt: str,
        contexto_adicional: Optional[Dict[str, Any]] = None,
        tipo_evaluacion: str = "PRUEBA",
    ) -> str:
        """
        Sintetiza la consulta semántica óptima para el modelo de embeddings y búsqueda híbrida.
        """
        ctx = contexto_adicional or {}
        curso = (ctx.get("nombre_curso") or ctx.get("asignatura") or "").strip()
        titulo = (ctx.get("titulo_evaluacion") or ctx.get("titulo") or "").strip()
        prompt_clean = (raw_prompt or "").strip()

        # Limpiar títulos genéricos ("Evaluación 1", "Prueba 1", "Evaluación de PRUEBA")
        titulo_limpio = ""
        if titulo and not re.search(r"^(evaluaci[oó]n|prueba|control|test|gu[ií]a)\s*(\d+|de\s+\w+)?$", titulo, re.IGNORECASE):
            titulo_limpio = titulo

        domain_keywords = self.extract_domain_topics(prompt_clean)
        is_procedural = self.is_procedural_or_empty(prompt_clean)

        # Caso A: El docente especificó conceptos claros en su instrucción
        if not is_procedural and domain_keywords:
            topics_str = " ".join(domain_keywords)
            if curso:
                return f"{curso}: {topics_str}. Conceptos fundamentales, definiciones, mecanismos y aplicación práctica."
            return f"{topics_str}. Conceptos fundamentales, definiciones y mecanismos."

        # Caso B: El prompt es procedural/vacío pero tenemos título específico y curso
        if curso and titulo_limpio:
            return f"Asignatura {curso}: {titulo_limpio}. Conceptos, principios teóricos, definiciones y ejercicios de {titulo_limpio}."

        # Caso C: Solo tenemos curso
        if curso:
            return f"Contenidos y conceptos fundamentales de {curso}. Principios teóricos, definiciones, métodos y aplicaciones prácticas."

        # Caso D: Solo tenemos título
        if titulo_limpio:
            return f"Conceptos y principios de {titulo_limpio}. Definiciones teóricas, propiedades y métodos."

        # Caso E: Si todo es genérico, retornar texto académico base pero sustantivo
        if prompt_clean and not is_procedural:
            return prompt_clean

        return f"Conceptos fundamentales, definiciones teóricas, propiedades y aplicaciones prácticas para evaluación de {tipo_evaluacion.lower()}."

    def generate_hyde_expansion(self, topic_query: str, tipo_evaluacion: str = "PRUEBA") -> str:
        """
        Genera una expansión sintética de apunte pedagógico (Hypothetical Document Embeddings).
        Proporciona un fragmento canónico denso en vocabulario académico para mejorar la
        captura semántica en espacios vectoriales.
        """
        return (
            f"Material académico de cátedra universitaria. {topic_query} "
            f"El documento expone los fundamentos conceptuales, taxonomías, características esenciales, "
            f"fórmulas, modelos de análisis, ventajas y desventajas, y casos de estudio aplicados "
            f"para la preparación y evaluación de estudiantes en {tipo_evaluacion.lower()}."
        )


query_transformer = QueryTransformer()
