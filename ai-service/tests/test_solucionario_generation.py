import uuid
from schemas.template_schemas import (
    BloqueCodigoFuente,
    BloqueItemPregunta,
    BloqueSeccionTitulo,
    BloqueTextoLibre,
    DocumentoSolucionarioJSON,
    RespuestaBloquesSolucionarioJSON,
    get_dynamic_json_schema,
)
from api.v1.generate import GenerateInstrumentRequest
from services.prompt_service import prompt_service
from services.generation_service import _assemble_document_with_scaffold


def test_dynamic_json_schema_solucionario():
    schema = get_dynamic_json_schema("SOLUCIONARIO")
    assert schema["type"] == "object"
    assert "properties" in schema
    assert "bloques" in schema["properties"]
    assert "configuracion_global" not in schema["properties"]
    assert "version" not in schema["properties"]
    assert "tipo_plantilla" not in schema["properties"]


def test_solucionario_pydantic_validation():
    data = {
        "bloques": [
            {
                "id": "b_sec",
                "tipo": "SECCION_TITULO",
                "contenido": {"numero_seccion": "1", "titulo": "Solucionario Oficial"},
            },
            {
                "id": "b_preg",
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "1",
                    "enunciado": "¿Cuál es la complejidad del ordenamiento Quicksort en el caso promedio?",
                    "puntaje": 2.5,
                    "modalidad": "DESARROLLO",
                },
            },
            {
                "id": "b_resp",
                "tipo": "TEXTO_LIBRE",
                "contenido": {
                    "texto": "**Respuesta Modelo:** O(n log n).\\n\\n**Criterios de Corrección:**\\n- Demostración o justificación: 1.5 ptos.\\n- Complejidad exacta: 1.0 pto.",
                    "estilo": "DESTACADO",
                },
            },
            {
                "id": "b_code",
                "tipo": "CODIGO_FUENTE",
                "contenido": {
                    "lenguaje": "python",
                    "titulo_archivo": "quicksort.py",
                    "codigo": "def partition(arr, low, high): ...",
                },
            },
        ]
    }

    # Validación de respuesta simplificada de LLM
    resp = RespuestaBloquesSolucionarioJSON.model_validate(data)
    assert len(resp.bloques) == 4
    assert resp.bloques[0].tipo == "SECCION_TITULO"
    assert resp.bloques[1].tipo == "ITEM_PREGUNTA"
    assert resp.bloques[2].tipo == "TEXTO_LIBRE"
    assert resp.bloques[3].tipo == "CODIGO_FUENTE"

    # Validación de documento completo de Solucionario
    doc_data = {
        "version": 1,
        "tipo_plantilla": "SOLUCIONARIO",
        "titulo_documento": "Solucionario Prueba 1",
        "bloques": data["bloques"],
    }
    doc = DocumentoSolucionarioJSON.model_validate(doc_data)
    assert doc.tipo_plantilla == "SOLUCIONARIO"
    assert doc.titulo_documento == "Solucionario Prueba 1"
    assert len(doc.bloques) == 4


def test_solucionario_prompt_building_and_anti_abuse_safeguard():
    prueba_json = {
        "titulo_documento": "Examen de Programación Avanzada",
        "bloques": [
            {
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "1",
                    "enunciado": "Implemente una función en Python para recorrer un grafo por anchura (BFS).",
                    "puntaje": 3.0,
                },
            }
        ],
    }

    system_prompt, user_prompt = prompt_service.build_instrument_prompt(
        tipo_instrumento="SOLUCIONARIO",
        prueba_json=prueba_json,
        instrucciones="Enfocar en claridad y manejo de casos borde.",
        contexto_adicional={"asignatura": "Estructuras de Datos y Algoritmos"},
    )

    # 1. Validación de System Prompt especializado
    assert "Especialista en Evaluación Educativa y Docente Corrector de la Universidad de Talca" in system_prompt
    assert "SOLUCIONARIO Y PAUTA DE CORRECCIÓN OFICIAL" in system_prompt
    assert "SELECCIÓN MÚLTIPLE O V/F" in system_prompt
    assert "PREGUNTAS DE DESARROLLO Y EJERCICIOS NUMÉRICOS" in system_prompt
    assert "PREGUNTAS DE PROGRAMACIÓN Y CÓDIGO" in system_prompt

    # 2. Validación de Salvaguarda Pedagógica Anti-Abuso
    assert "SALVAGUARDA PEDAGÓGICA ANTI-ABUSO" in system_prompt
    nota_esperada = (
        "[NOTA PEDAGÓGICA: SmartEval provee solucionarios modelo para preguntas y ejercicios concretos. "
        "En proyectos extensos, se presenta únicamente la firma y lógica de la función núcleo para orientar la corrección docente.]"
    )
    assert nota_esperada in system_prompt

    # 3. Validación de User Prompt
    assert "Tipo de Instrumento Solicitado: SOLUCIONARIO" in user_prompt
    assert "Estructuras de Datos y Algoritmos" in user_prompt
    assert "Examen de Programación Avanzada" in user_prompt
    assert "Enfocar en claridad y manejo de casos borde." in user_prompt


def test_solucionario_scaffold_assembly():
    doc_base = DocumentoSolucionarioJSON(
        version=1,
        tipo_plantilla="SOLUCIONARIO",
        titulo_documento="Solucionario Control 1",
        bloques=[
            BloqueItemPregunta(
                contenido={
                    "numero": "1",
                    "enunciado": "Calcule la derivada de f(x) = x^3.",
                    "puntaje": "2.5",
                }
            ),
            BloqueItemPregunta(
                contenido={
                    "numero": "2",
                    "enunciado": "Determine los puntos críticos.",
                    "puntaje": "3.5",
                }
            ),
            BloqueTextoLibre(
                contenido={
                    "texto": "Puntos críticos: x = 0.",
                    "estilo": "DESTACADO",
                }
            ),
        ],
    )

    assembled = _assemble_document_with_scaffold(
        doc=doc_base,
        tipo_plantilla="SOLUCIONARIO",
        contexto_adicional={
            "nombre_curso": "Cálculo I",
            "periodo": "2026-1",
            "codigo_curso": "MAT-101",
        },
        nombre_docente="Dra. María González",
    )

    tipos_bloque = [b.tipo for b in assembled.bloques]

    # Encabezado institucional debe estar presente
    assert "ENCABEZADO_INSTITUCIONAL" in tipos_bloque
    enc = next(b for b in assembled.bloques if b.tipo == "ENCABEZADO_INSTITUCIONAL")
    assert enc.contenido.titulo_evaluacion == "SOLUCIONARIO Y PAUTA DE CORRECCIÓN"
    assert enc.contenido.asignatura == "Cálculo I"
    assert enc.contenido.docente == "Dra. María González"
    assert enc.contenido.puntaje_total == "6.0 puntos"  # 2.5 + 3.5

    # DATOS_ESTUDIANTE debe ser OMITIDO en solucionarios
    assert "DATOS_ESTUDIANTE" not in tipos_bloque

    # INSTRUCCIONES_GENERALES para solucionario
    assert "INSTRUCCIONES_GENERALES" in tipos_bloque
    inst = next(b for b in assembled.bloques if b.tipo == "INSTRUCCIONES_GENERALES")
    assert any("soluciones modelo" in item for item in inst.contenido.items)


def test_generate_instrument_request_solucionario():
    req = GenerateInstrumentRequest(
        ref_evaluacion=uuid.uuid4(),
        tipo_instrumento="SOLUCIONARIO",
        prueba_json={"titulo": "Test", "bloques": []},
        instrucciones="Generar pauta completa",
    )
    assert req.tipo_instrumento == "SOLUCIONARIO"
