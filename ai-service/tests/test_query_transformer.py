import pytest
from services.query_transformer import QueryTransformer


def test_query_transformer_detects_procedural_queries():
    transformer = QueryTransformer()
    assert transformer.is_procedural_or_empty("") is True
    assert transformer.is_procedural_or_empty("   ") is True
    assert transformer.is_procedural_or_empty("Crea 6 preguntas") is True
    assert transformer.is_procedural_or_empty("Genera una prueba con 5 alternativas") is True
    assert transformer.is_procedural_or_empty("haz un control") is True

    # Consultas sustanciales no deben ser detectadas como procedurales
    assert transformer.is_procedural_or_empty("Preguntas sobre árboles binarios de búsqueda y AVL") is False
    assert transformer.is_procedural_or_empty("Algoritmos de ordenamiento MergeSort y QuickSort") is False


def test_query_transformer_synthesizes_from_course_metadata():
    transformer = QueryTransformer()

    # Caso 1: Prompt procedural "Crea 6 preguntas" con contexto de curso
    transformed = transformer.transform_query(
        raw_prompt="Crea 6 preguntas",
        contexto_adicional={
            "nombre_curso": "Introducción a la Computación",
            "titulo_evaluacion": "Evaluación de PRUEBA",
        },
        tipo_evaluacion="PRUEBA",
    )
    assert "Introducción a la Computación" in transformed
    assert "conceptos fundamentales" in transformed.lower()
    # No debe contener el número 6 ni "crea"
    assert "6" not in transformed

    # Caso 2: Prompt con conceptos específicos
    transformed_specific = transformer.transform_query(
        raw_prompt="Preguntas sobre memoria virtual y paginación",
        contexto_adicional={
            "nombre_curso": "Sistemas Operativos",
        },
        tipo_evaluacion="PRUEBA",
    )
    assert "Sistemas Operativos" in transformed_specific
    assert "memoria" in transformed_specific
    assert "virtual" in transformed_specific
    assert "paginación" in transformed_specific


def test_query_transformer_hyde_expansion():
    transformer = QueryTransformer()
    topic = "Estructuras de datos en grafos y árboles"
    hyde_text = transformer.generate_hyde_expansion(topic, tipo_evaluacion="PRUEBA")
    assert "Material académico de cátedra universitaria" in hyde_text
    assert topic in hyde_text
    assert "prueba" in hyde_text.lower()
