from schemas.template_schemas import (
    BloqueCodigoFuente,
    BloqueDatosEstudiante,
    BloqueEncabezado,
    BloqueImagenFigura,
    BloqueInstrucciones,
    BloqueItemPregunta,
    BloqueMatrizRubrica,
    BloqueMetadatosActividad,
    BloqueSeccionTitulo,
    BloqueTablaListaCotejo,
    BloqueTextoLibre,
    DocumentoPlantillaJSON,
    DocumentoPruebaJSON,
    DocumentoRubricaJSON,
    RespuestaBloquesGenericaJSON,
    RespuestaBloquesPruebaJSON,
    get_dynamic_json_schema,
)


def test_individual_blocks_instantiation():
    # 1. Encabezado
    enc = BloqueEncabezado(
        contenido={
            "institucion": "UTALCA",
            "asignatura": "Algoritmos",
            "docente": "Profesor Test",
            "fecha": "2026-09-20",
        }
    )
    assert enc.tipo == "ENCABEZADO_INSTITUCIONAL"
    assert enc.contenido.asignatura == "Algoritmos"
    assert enc.id.startswith("b_")

    # 2. Datos Estudiante
    est = BloqueDatosEstudiante(contenido={"mostrar_seccion": True})
    assert est.tipo == "DATOS_ESTUDIANTE"

    # 3. Metadatos Actividad
    meta = BloqueMetadatosActividad(contenido={"objetivo": "Evaluar estructuras"})
    assert meta.tipo == "METADATOS_ACTIVIDAD"

    # 4. Instrucciones
    inst = BloqueInstrucciones(contenido={"items": ["Regla 1", "Regla 2"]})
    assert len(inst.contenido.items) == 2

    # 5. Sección Título
    sec = BloqueSeccionTitulo(contenido={"numero_seccion": "1", "titulo": "Parte I: Desarrollo"})
    assert sec.contenido.numero_seccion == "1"

    # 6. Item Pregunta (Desarrollo y Alternativas)
    preg = BloqueItemPregunta(
        contenido={
            "numero": "1",
            "enunciado": "¿Qué es la complejidad asintótica?",
            "puntaje": 2.0,
            "modalidad": "DESARROLLO",
            "opciones_alternativas": [],
            "sub_incisos": [],
        }
    )
    assert preg.contenido.puntaje == 2.0

    # 7. Código Fuente
    code = BloqueCodigoFuente(contenido={"lenguaje": "python", "codigo": "print('hola')"})
    assert code.contenido.lenguaje == "python"

    # 8. Imagen Figura
    img = BloqueImagenFigura(contenido={"url": "https://example.com/fig.png", "epigrafe": "Fig 1"})
    assert img.contenido.ancho_porcentaje == 80

    # 9. Matriz Rúbrica
    rub = BloqueMatrizRubrica(
        contenido={
            "cantidad_columnas": 3,
            "niveles": [
                {"id": "n1", "titulo": "INSUFICIENTE", "rango_nota": "(1.0 – 3.9)"},
                {"id": "n2", "titulo": "ACEPTABLE", "rango_nota": "(4.0 – 5.9)"},
                {"id": "n3", "titulo": "SOBRESALIENTE", "rango_nota": "(6.0 – 7.0)"},
            ],
            "criterios": [
                {
                    "id": "c1",
                    "nombre": "Corrección técnica",
                    "peso_porcentaje": 100.0,
                    "descriptores_por_nivel": {
                        "n1": "Código no compila",
                        "n2": "Código funcional básico",
                        "n3": "Código óptimo y modular",
                    },
                }
            ],
        }
    )
    assert rub.contenido.cantidad_columnas == 3
    assert len(rub.contenido.niveles) == 3
    assert len(rub.contenido.criterios) == 1
    assert rub.contenido.criterios[0].peso_porcentaje == 100.0

    # 10. Tabla Lista Cotejo
    cot = BloqueTablaListaCotejo(
        contenido={
            "items": [
                {"numero": 1, "indicador": "Incluye diagrama UML", "puntaje_maximo": 2.0}
            ]
        }
    )
    assert cot.contenido.items[0].puntaje_maximo == 2.0

    # 11. Texto Libre
    txt = BloqueTextoLibre(contenido={"contenido": "Nota al pie", "estilo": "CONSIDERACIONES"})
    assert txt.contenido.estilo == "CONSIDERACIONES"


def test_documento_prueba_validation():
    data = {
        "version": 1,
        "tipo_plantilla": "PRUEBA",
        "titulo_documento": "Prueba Solemne 1",
        "configuracion_global": {
            "tamano_hoja": "LETTER",
            "margenes": "NORMAL",
            "tamano_fuente_base": 11,
            "mostrar_numeracion_pagina": True,
            "incluir_qr_evaluacion": False,
            "posicion_qr": "TOP_RIGHT",
        },
        "bloques": [
            {
                "id": "b_enc",
                "tipo": "ENCABEZADO_INSTITUCIONAL",
                "contenido": {
                    "institucion": "Universidad de Talca",
                    "asignatura": "Computación",
                    "docente": "Prof. Pérez",
                    "titulo_evaluacion": "Control 1",
                    "puntaje_total": "6.0",
                },
            },
            {
                "id": "b_preg",
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "1",
                    "enunciado": "Explique el algoritmo de Dijkstra",
                    "puntaje": 3.0,
                    "modalidad": "DESARROLLO",
                    "tipo_respuesta": "LINEAS_PUNTEADAS",
                    "cantidad_lineas": 5,
                },
            },
        ],
    }

    doc = DocumentoPruebaJSON.model_validate(data)
    assert doc.tipo_plantilla == "PRUEBA"
    assert len(doc.bloques) == 2
    assert doc.bloques[1].tipo == "ITEM_PREGUNTA"

    # También debe validar como el modelo general DocumentoPlantillaJSON
    general = DocumentoPlantillaJSON.model_validate(data)
    assert general.titulo_documento == "Prueba Solemne 1"


def test_documento_rubrica_validation():
    data = {
        "version": 1,
        "tipo_plantilla": "RUBRICA",
        "titulo_documento": "Rubrica Proyecto Final",
        "bloques": [
            {
                "id": "b_rub",
                "tipo": "MATRIZ_RUBRICA",
                "contenido": {
                    "cantidad_columnas": 3,
                    "niveles": [
                        {"id": "lvl1", "titulo": "INSUFICIENTE", "rango_nota": "(1.0 - 3.9)"},
                        {"id": "lvl2", "titulo": "ACEPTABLE", "rango_nota": "(4.0 - 5.9)"},
                        {"id": "lvl3", "titulo": "EXCELENTE", "rango_nota": "(6.0 - 7.0)"},
                    ],
                    "criterios": [
                        {
                            "id": "crit1",
                            "nombre": "Arquitectura",
                            "peso_porcentaje": 50,
                            "descriptores_por_nivel": {"lvl1": "Deficiente", "lvl2": "Regular", "lvl3": "Excelente"},
                        },
                        {
                            "id": "crit2",
                            "nombre": "Documentacion",
                            "peso_porcentaje": 50,
                            "descriptores_por_nivel": {"lvl1": "Sin docs", "lvl2": "Docs basicos", "lvl3": "Docs completos"},
                        },
                    ],
                },
            }
        ],
    }

    doc = DocumentoRubricaJSON.model_validate(data)
    assert doc.tipo_plantilla == "RUBRICA"
    assert len(doc.bloques) == 1
    assert doc.bloques[0].tipo == "MATRIZ_RUBRICA"
    assert doc.bloques[0].contenido.cantidad_columnas == 3
    assert len(doc.bloques[0].contenido.niveles) == 3


def test_get_dynamic_json_schema():
    schema_prueba = get_dynamic_json_schema("PRUEBA")
    assert schema_prueba["type"] == "object"
    assert "properties" in schema_prueba
    assert "bloques" in schema_prueba["properties"]

    schema_rubrica = get_dynamic_json_schema("RUBRICA")
    assert schema_rubrica["type"] == "object"

    schema_cotejo = get_dynamic_json_schema("PAUTA_COTEJO")
    assert schema_cotejo["type"] == "object"


def test_sub_inciso_and_item_pregunta_alias_auto_healing():
    # Caso idéntico al del log donde el LLM generó 'texto' en sub_incisos en lugar de 'enunciado'
    data = {
        "version": 1,
        "tipo_plantilla": "PRUEBA",
        "titulo_documento": "Prueba 1",
        "configuracion_global": {},
        "bloques": [
            {
                "id": "b_1",
                "tipo": "ITEM_PREGUNTA",
                "salto_pagina_antes": False,
                "contenido": {
                    "numero": 1,
                    "pregunta": "¿Explique el funcionamiento de los árboles AVL?",
                    "puntaje": "3.0",
                    "sub_incisos": [
                        {"letra": "a", "texto": "Explique el peor caso de búsqueda.", "id": "b_sub1"},
                        {"letra": "b", "texto": "Realice un diagrama de rotación doble.", "id": "b_sub2"},
                    ],
                    "opciones_alternativas": [
                        {"letra": "A", "enunciado": "Opción balanceada", "id": "b_alt1"},
                    ],
                },
            }
        ],
    }

    doc = DocumentoPruebaJSON.model_validate(data)
    pregunta = doc.bloques[0]
    assert pregunta.contenido.enunciado == "¿Explique el funcionamiento de los árboles AVL?"
    assert pregunta.contenido.numero == "1"
    assert len(pregunta.contenido.sub_incisos) == 2
    assert pregunta.contenido.sub_incisos[0].enunciado == "Explique el peor caso de búsqueda."
    assert pregunta.contenido.sub_incisos[1].enunciado == "Realice un diagrama de rotación doble."
    assert pregunta.contenido.opciones_alternativas[0].texto == "Opción balanceada"


def test_configuracion_global_case_insensitivity():
    # Caso donde el LLM genera 'normal', 'compacto', 'letter', 'a4', 'superior_derecha' en minúsculas
    data = {
        "version": 1,
        "tipo_plantilla": "PRUEBA",
        "titulo_documento": "Prueba de Normalización",
        "configuracion_global": {
            "margenes": "normal",
            "tamano_hoja": "letter",
            "tamano_fuente_base": "12",
            "posicion_qr": "superior_derecha",
        },
        "bloques": [],
    }

    doc = DocumentoPruebaJSON.model_validate(data)
    assert doc.configuracion_global.margenes == "NORMAL"
    assert doc.configuracion_global.tamano_hoja == "LETTER"
    assert doc.configuracion_global.tamano_fuente_base == 12
    assert doc.configuracion_global.posicion_qr == "TOP_RIGHT"

    # Probar también compacto y a4
    data["configuracion_global"]["margenes"] = "compacto"
    data["configuracion_global"]["tamano_hoja"] = "a4"
    doc2 = DocumentoPruebaJSON.model_validate(data)
    assert doc2.configuracion_global.margenes == "COMPACTO"
    assert doc2.configuracion_global.tamano_hoja == "A4"


def test_respuesta_bloques_models():
    # El LLM responde únicamente con el objeto {'bloques': [...]}
    data_llm = {
        "bloques": [
            {
                "id": "b_sec",
                "tipo": "SECCION_TITULO",
                "contenido": {"numero_seccion": "1", "titulo": "Desarrollo"},
            },
            {
                "id": "b_pregunta",
                "tipo": "ITEM_PREGUNTA",
                "contenido": {
                    "numero": "1",
                    "enunciado": "¿Qué es la heurística A*?",
                    "puntaje": "2.5",
                    "modalidad": "DESARROLLO",
                },
            },
        ]
    }

    resp_prueba = RespuestaBloquesPruebaJSON.model_validate(data_llm)
    assert len(resp_prueba.bloques) == 2
    assert resp_prueba.bloques[0].tipo == "SECCION_TITULO"
    assert resp_prueba.bloques[1].tipo == "ITEM_PREGUNTA"

    resp_generica = RespuestaBloquesGenericaJSON.model_validate(data_llm)
    assert len(resp_generica.bloques) == 2


def test_dynamic_json_schema_only_contains_bloques():
    schema = get_dynamic_json_schema("PRUEBA")
    assert "properties" in schema
    assert "bloques" in schema["properties"]
    # Comprobar que no sobrecarga al LLM con metadatos de configuración visual
    assert "configuracion_global" not in schema["properties"]
    assert "version" not in schema["properties"]
    assert "tipo_plantilla" not in schema["properties"]


def test_datos_estudiante_matricula_field():
    # 1. Sin especificar mostrar_matricula (debe ser False por defecto)
    est_default = BloqueDatosEstudiante(contenido={"mostrar_nombre": True, "mostrar_rut": True})
    assert est_default.contenido.mostrar_matricula is False
    assert est_default.contenido.mostrar_rut is True

    # 2. Especificando mostrar_matricula=True
    est_con_matricula = BloqueDatosEstudiante(
        contenido={"mostrar_nombre": True, "mostrar_matricula": True}
    )
    assert est_con_matricula.contenido.mostrar_matricula is True

    # 3. Serialización JSON (dict) y deserialización
    dumped = est_con_matricula.model_dump()
    assert dumped["contenido"]["mostrar_matricula"] is True
    reconstruido = BloqueDatosEstudiante.model_validate(dumped)
    assert reconstruido.contenido.mostrar_matricula is True



