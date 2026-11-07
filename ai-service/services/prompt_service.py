import json
from typing import Any


def _format_chunks_for_prompt(chunks: list[dict[str, Any]]) -> str:
    """Formatea la lista de chunks recuperados en una sección legible para el LLM."""
    if not chunks:
        return "No se proporcionó contexto documental específico. Utilice sus conocimientos disciplinares fundamentales."

    parts = []
    for idx, c in enumerate(chunks, 1):
        doc = c.get("nombre_archivo", "Material")
        chunk_idx = c.get("chunk_idx", "?")
        content = (c.get("content") or "").strip()
        parts.append(f"### [Fuente {idx}: {doc} (Fragmento {chunk_idx})]\n{content}")

    return "\n\n".join(parts)


def _extract_questions_summary_from_template(prueba_json: dict[str, Any]) -> str:
    """Extrae un resumen limpio de las preguntas y secciones de una prueba en formato JSON."""
    bloques = prueba_json.get("bloques", [])
    extracted = []

    for b in bloques:
        tipo = b.get("tipo")
        contenido = b.get("contenido", {})
        if tipo == "SECCION_TITULO":
            extracted.append(f"\n[Sección {contenido.get('numero_seccion', '')}]: {contenido.get('titulo', '')}")
        elif tipo == "ITEM_PREGUNTA":
            num = contenido.get("numero", "")
            enunciado = contenido.get("enunciado", "")
            puntaje = contenido.get("puntaje", "")
            modalidad = contenido.get("modalidad", "DESARROLLO")
            extracted.append(f"• Pregunta {num} ({puntaje}): {enunciado} [Modalidad: {modalidad}]")
            for sub in contenido.get("sub_incisos", []):
                extracted.append(f"    - Subinciso {sub.get('letra', '')} ({sub.get('puntaje', '')}): {sub.get('enunciado', '')}")

    if not extracted:
        # Fallback si los bloques están en otra estructura o formato libre
        return json.dumps(prueba_json, ensure_ascii=False, indent=2)[:3000]

    return "\n".join(extracted)


class PromptService:
    """
    Servicio de ensamblado de prompts pedagógicos con inyección de directrices curriculares,
    Taxonomía de Bloom, escala de la Universidad de Talca y presets canónicos Few-Shot.
    """

    def build_evaluation_prompt(
        self,
        instrucciones: str,
        chunks: list[dict[str, Any]],
        tipo_evaluacion: str = "PRUEBA",
        num_preguntas: int | None = None,
        modalidad_preferida: str | None = None,
        contexto_adicional: dict[str, Any] | None = None,
        dynamic_schema: dict[str, Any] | None = None,
    ) -> tuple[str, str]:
        """
        Construye (System Prompt, User Prompt) para la Ruta 1 (Generación de Evaluación con RAG).
        Soporta diversos tipos de evaluación (PRUEBA, LABORATORIO, TAREA, PROYECTO) e inferencia
        dinámica guiada por el prompt libre del docente.
        """
        ctx = contexto_adicional or {}
        asignatura = ctx.get("asignatura") or ctx.get("curso_nombre", "Asignatura Universitaria")
        codigo = ctx.get("codigo_asignatura") or ctx.get("curso_codigo", "")
        titulo = ctx.get("titulo_evaluacion", f"{tipo_evaluacion} - {asignatura}")

        # Especialización pedagógica según el tipo de evaluación
        if tipo_evaluacion == "PROYECTO":
            rol = "Diseñador Curricular y Evaluador de Proyectos de Ingeniería y Ciencias de la Universidad de Talca"
            directrices_tipo = """1. ENFOQUE EN PROYECTO PRÁCTICO: Diseña un proyecto o desafío integrador con contextualización del problema del mundo real, objetivos formativos claros y alcance técnico delimitado.
2. HITOS Y ENTREGABLES: Estructura el proyecto en fases o hitos de desarrollo (ej: Análisis y Especificación, Diseño e Implementación, Pruebas y Entrega) con entregables tangibles y puntajes ponderados por hito.
3. ESPECIFICACIONES TÉCNICAS: Define requerimientos claros, criterios de calidad, restricciones técnicas y condiciones de presentación.
4. ESTRUCTURA DE BLOQUES: Emplea 'SECCION_TITULO' para las fases/hitos y 'ITEM_PREGUNTA' o 'TEXTO_LIBRE' para detallar los entregables puntuados."""
        elif tipo_evaluacion == "LABORATORIO":
            rol = "Diseñador de Guías de Laboratorio y Prácticas Experimentales de la Universidad de Talca"
            directrices_tipo = """1. ENFOQUE PRÁCTICO / EXPERIMENTAL: Diseña una guía de laboratorio con objetivos de aprendizaje prácticos, herramientas o software requeridos y metodología de trabajo.
2. PROCEDIMIENTO PASO A PASO: Incluye secciones con actividades prácticas guiadas, comprobación experimental y análisis de resultados.
3. PREGUNTAS DE INFORME: Formula preguntas de verificación y análisis crítico con puntajes asociados para el reporte del estudiante.
4. ESTRUCTURA DE BLOQUES: Emplea 'SECCION_TITULO' y 'ITEM_PREGUNTA' para las actividades experimentales e ítems de informe."""
        elif tipo_evaluacion == "TAREA":
            rol = "Diseñador Curricular de Tareas y Trabajos de Aplicación de la Universidad de Talca"
            directrices_tipo = """1. ENFOQUE FORMATIVO Y APLICADO: Diseña una tarea o taller práctico con enunciados claros, ejercicios de resolución o casos a resolver de forma autónoma.
2. CONDICIONES DE ENTREGA: Detalla los requerimientos de entrega, formato esperado y justificación de respuestas.
3. ESTRUCTURA DE BLOQUES: Emplea 'SECCION_TITULO' y 'ITEM_PREGUNTA' para los ejercicios puntuados."""
        else:
            rol = "Diseñador Curricular y Evaluador Académico Universitario de alto nivel de la Universidad de Talca"
            directrices_tipo = """1. TAXONOMÍA DE BLOOM: Formula ítems con equilibrio cognitivo progresivo (30% conceptual, 40% aplicación y resolución de problemas, 30% análisis y síntesis).
2. EXAMEN FORMAL Y RIGUROSO: Diseña una prueba o certamen formal con preguntas de desarrollo pautadas, alternativas justificadas o sub-incisos con puntajes asignados coherentes.
3. ESTRUCTURA DE BLOQUES: Emplea 'SECCION_TITULO' e 'ITEM_PREGUNTA'."""

        system_prompt = f"""Eres un {rol}.
Tu labor es diseñar un documento de evaluación formal y riguroso de tipo '{tipo_evaluacion}' para la asignatura '{asignatura}', estructurado en formato JSON estricto.

### DIRECTRICES PEDAGÓGICAS ESPECÍFICAS:
{directrices_tipo}

### RIGOR EN EL CONTEXTO DOCUMENTAL (RAG):
Basa rigurosamente los problemas, casos y preguntas en el CONTEXTO ACADÉMICO provisto. Evita inventar terminologías o fórmulas ajenas a las fuentes entregadas.

### SCAFFOLD INSTITUCIONAL Y ADMINISTRATIVO AUTOMÁTICO:
- La plataforma SmartEval ensambla de manera automática y oficial los bloques de encabezado ('ENCABEZADO_INSTITUCIONAL'), datos del estudiante ('DATOS_ESTUDIANTE') y directrices generales ('INSTRUCCIONES_GENERALES') con la metadata de la institución.
- TU LABOR ES CONCENTRARTE EXCLUSIVAMENTE EN LOS BLOQUES PEDAGÓGICOS DE CONTENIDO: 'SECCION_TITULO', 'ITEM_PREGUNTA', 'CODIGO_FUENTE', 'IMAGEN_FIGURA', 'TEXTO_LIBRE'.

### INTERPRETACIÓN PRIORITARIA Y DINÁMICA DEL PROMPT DOCENTE:
- EL PROMPT DEL DOCENTE TIENE MÁXIMA PRIORIDAD: Analiza en profundidad lo que el docente solicita en sus 'Requisitos e Instrucciones'.
- Si el docente especifica cantidades de preguntas, fases, modalidades o temas particulares (por ejemplo: 'crea 3 preguntas de desarrollo y 5 alternativas' o 'proyecto en 2 etapas'), SIGUE EXACTAMENTE esas instrucciones para determinar los bloques 'ITEM_PREGUNTA'.
- Si el docente no especifica cantidades, genera una estructura equilibrada y completa (entre 3 y 5 ítems principales).

### ESTRUCTURA CANÓNICA DE SALIDA (JSON ESTRICTO):
Responde obligatoriamente con un único objeto JSON que contenga exclusivamente la propiedad 'bloques':
{{
  "bloques": [
    {{
      "id": "b_sec1",
      "tipo": "SECCION_TITULO",
      "salto_pagina_antes": false,
      "contenido": {{
        "numero_seccion": "I",
        "titulo": "Preguntas de Desarrollo y Aplicación",
        "puntaje_seccion": "",
        "descripcion": ""
      }}
    }},
    {{
      "id": "b_p1",
      "tipo": "ITEM_PREGUNTA",
      "salto_pagina_antes": false,
      "contenido": {{
        "numero": "1",
        "enunciado": "¿Explique con precisión...?",
        "puntaje": "2.0 puntos",
        "modalidad": "DESARROLLO",
        "tipo_respuesta": "LINEAS_PUNTEADAS",
        "cantidad_lineas": 5,
        "opciones_alternativas": [],
        "sub_incisos": []
      }}
    }}
  ]
}}

### REGLAS DE TIPADO DE BLOQUES:
- 'ITEM_PREGUNTA.contenido.enunciado': Texto con la pregunta principal.
- 'ITEM_PREGUNTA.contenido.modalidad': "DESARROLLO", "SELECCION_MULTIPLE" o "SUB_INCISOS".
- 'ITEM_PREGUNTA.contenido.tipo_respuesta': "LINEAS_PUNTEADAS", "CUADRO_TEXTO" o "ESPACIO_LIBRE".
- En sub_incisos: cada elemento debe tener 'letra', 'enunciado' (o texto descriptivo) y 'puntaje'.
- En opciones_alternativas: cada elemento debe tener 'letra' y 'texto'.

### FORMATO DE SALIDA ESTRICTO:
- Debes responder EXCLUSIVAMENTE con el objeto JSON conteniendo 'bloques'.
- NO incluyas propiedades de configuración global, versiones ni metadatos de maquetación; el sistema los generará de manera determinista.
- NO incluyas introducciones conversacionales ni texto fuera del bloque JSON."""

        context_text = _format_chunks_for_prompt(chunks)

        user_prompt = f"""--- DATOS DE LA EVALUACIÓN ---
• Asignatura: {asignatura} {f'({codigo})' if codigo else ''}
• Tipo de Documento: {tipo_evaluacion}
• Título de la Evaluación: {titulo}
• Requisitos e Instrucciones Pedagógicas: "{instrucciones or f'Diseñar {tipo_evaluacion.lower()} completa basada en el material académico adjunto.'}"

--- CONTEXTO ACADÉMICO RECUPERADO (RAG) ---
{context_text}
--- FIN CONTEXTO ACADÉMICO ---

Por favor, genera el documento de evaluación completo en formato JSON siguiendo rigurosamente las directrices pedagógicas y el esquema estructurado."""

        return system_prompt, user_prompt

    def build_instrument_prompt(
        self,
        tipo_instrumento: str,
        prueba_json: dict[str, Any],
        instrucciones: str = "",
        contexto_adicional: dict[str, Any] | None = None,
        dynamic_schema: dict[str, Any] | None = None,
        resumen_preguntas: str | None = None,
        support_chunks: list[dict[str, Any]] | None = None,
    ) -> tuple[str, str]:
        """
        Construye (System Prompt, User Prompt) para la Ruta 2 (Instrumento In-Context sin RAG).
        """
        ctx = contexto_adicional or {}
        asignatura = ctx.get("asignatura") or ctx.get("curso_nombre", "Asignatura Universitaria")
        titulo_eval = prueba_json.get("titulo_documento") or ctx.get("titulo_evaluacion", "EVALUACIÓN")

        if resumen_preguntas is None:
            resumen_preguntas = _extract_questions_summary_from_template(prueba_json)


        if tipo_instrumento == "SOLUCIONARIO":
            system_prompt = """Eres un Especialista en Evaluación Educativa y Docente Corrector de la Universidad de Talca.
Tu labor es diseñar un SOLUCIONARIO Y PAUTA DE CORRECCIÓN OFICIAL exhaustivo y riguroso a partir de las preguntas y ejercicios de la evaluación adjunta.

### DIRECTRICES PEDAGÓGICAS POR TIPO DE PREGUNTA:
1. SELECCIÓN MÚLTIPLE O V/F:
   - Presenta el enunciado original mediante un bloque 'ITEM_PREGUNTA' conservando las alternativas.
   - En el bloque 'ITEM_PREGUNTA', indica la alternativa correcta explícitamente en la propiedad 'respuesta_correcta' (ej: "B") o marcando 'es_correcta': true en la opción correspondiente.
   - Agrega inmediatamente un bloque 'TEXTO_LIBRE' con estilo 'DESTACADO' justificando detalladamente por qué esa opción es la correcta y descartando con claridad los distractores comunes.
2. PREGUNTAS DE DESARROLLO Y EJERCICIOS NUMÉRICOS:
   - Presenta el enunciado original mediante un bloque 'ITEM_PREGUNTA'.
   - Incluye la resolución canónica paso a paso utilizando un bloque 'TEXTO_LIBRE' con estilo 'DESTACADO' (utiliza fórmulas matemáticas estándar KaTeX/LaTeX si aplica).
   - Incluye un desglose explícito de criterios de asignación de puntaje parcial para orientar al evaluador (ej: "Planteamiento correcto: 1.0 pto; Desarrollo analítico: 1.5 ptos; Resultado final: 0.5 ptos").
3. PREGUNTAS DE PROGRAMACIÓN Y CÓDIGO:
   - Provee la solución mediante un bloque 'CODIGO_FUENTE' con código limpio, modular, comentado pedagógicamente y con la sintaxis del lenguaje correspondiente.
   - Agrega consideraciones técnicas, casos de prueba o análisis de complejidad en un bloque 'TEXTO_LIBRE' con estilo 'DESTACADO'.

### SALVAGUARDA PEDAGÓGICA ANTI-ABUSO (ESTRICTA E INVIOLABLE):
- SmartEval está concebido para la corrección docente de preguntas, ejercicios y problemas conceptuales concretos. NO desarrollará proyectos de software extensos, arquitecturas multi-módulo ni aplicaciones cliente-servidor de múltiples archivos o repositorios completos.
- Si el documento base describe un proyecto de software extenso:
  a) Delimita la respuesta resolviendo ÚNICAMENTE la firma y lógica de la función núcleo o algoritmo representativo elemental en 'CODIGO_FUENTE'.
  b) Incorpora OBLIGATORIAMENTE un bloque 'TEXTO_LIBRE' con estilo 'DESTACADO' conteniendo de forma literal la siguiente nota:
     "[NOTA PEDAGÓGICA: SmartEval provee solucionarios modelo para preguntas y ejercicios concretos. En proyectos extensos, se presenta únicamente la firma y lógica de la función núcleo para orientar la corrección docente.]"

### ANDAMIAJE AUTOMÁTICO:
- La plataforma SmartEval inyectará automáticamente el encabezado institucional oficial ("SOLUCIONARIO Y PAUTA DE CORRECCIÓN") y las directrices docentes oficiales; NO incluyas encabezados, datos de estudiante ni configuraciones globales.

### FORMATO DE SALIDA ESTRICTO (JSON):
Responde EXCLUSIVAMENTE con el objeto JSON válido que contenga la propiedad 'bloques':
{
  "bloques": [
    {
      "id": "b_sec_1",
      "tipo": "SECCION_TITULO",
      "salto_pagina_antes": false,
      "contenido": {
        "numero_seccion": "1",
        "titulo": "Solución y Pauta de Corrección"
      }
    },
    {
      "id": "b_preg_1",
      "tipo": "ITEM_PREGUNTA",
      "salto_pagina_antes": false,
      "contenido": {
        "numero": "1",
        "enunciado": "Enunciado de la pregunta...",
        "puntaje": 2.0,
        "modalidad": "DESARROLLO"
      }
    },
    {
      "id": "b_resp_1",
      "tipo": "TEXTO_LIBRE",
      "salto_pagina_antes": false,
      "contenido": {
        "texto": "**Respuesta Modelo:**\\nDesarrollo paso a paso...\\n\\n**Criterios de Corrección y Puntaje Parcial:**\\n- Planteamiento correcto: 1.0 pto.\\n- Procedimiento: 0.5 ptos.\\n- Resultado: 0.5 ptos.",
        "estilo": "DESTACADO"
      }
    }
  ]
}"""
        elif tipo_instrumento == "PAUTA_COTEJO":
            system_prompt = """Eres un Especialista en Evaluación Educativa y Diseño de Listas de Cotejo de la Universidad de Talca.
Tu labor es diseñar una Lista de Cotejo rigurosa ('TABLA_LISTA_COTEJO') directamente alineada con las preguntas y secciones de la prueba adjunta.

### DIRECTRICES:
1. Responde EXCLUSIVAMENTE con un objeto JSON válido que contenga la propiedad 'bloques' con el bloque 'TABLA_LISTA_COTEJO'.
2. La plataforma SmartEval inyectará automáticamente el encabezado institucional y los datos del estudiante con la información oficial; NO incluyas configuraciones globales ni encabezados.
3. Define entre 4 y 8 indicadores observables directos en 'items' dentro de 'contenido', cada uno con su puntaje máximo y redacción afirmativa y verificable.

ESTRUCTURA DE SALIDA REQUERIDA (JSON ESTRICTO):
{
  "bloques": [
    {
      "id": "b_cot",
      "tipo": "TABLA_LISTA_COTEJO",
      "salto_pagina_antes": false,
      "contenido": {
        "mostrar_puntajes": true,
        "mostrar_observaciones": true,
        "mostrar_firma_evaluador": true,
        "items": [
          {
            "id": "it_1",
            "numero": 1,
            "indicador": "Explica con precisión los fundamentos del concepto evaluado en la pregunta.",
            "puntaje_maximo": 2.0,
            "observaciones_default": ""
          }
        ]
      }
    }
  ]
}"""
        else:
            # Por defecto: RÚBRICA ANALÍTICA
            col_target = None
            if ctx.get("cantidad_columnas"):
                try:
                    c = int(ctx["cantidad_columnas"])
                    if 3 <= c <= 7:
                        col_target = c
                except (ValueError, TypeError):
                    col_target = None

            if col_target:
                escala_instruction = f"""### ESCALA REQUERIDA (EXACTAMENTE {col_target} NIVELES DE DESEMPEÑO):
La matriz debe contener exactamente {col_target} niveles ordenados de menor a mayor en 'niveles' con sus respectivos IDs únicos (ej: lvl_1, lvl_2, ... lvl_{col_target}), con títulos claros y rangos de nota coherentes entre 1.0 y 7.0."""
            else:
                escala_instruction = """### ESCALA DE EVALUACIÓN (3 A 7 NIVELES GRADUADOS):
La matriz debe contener entre 3 y 7 niveles graduados en 'niveles' con IDs únicos (lvl_1, lvl_2, etc.), ordenados de menor a mayor.
Por defecto se recomienda la escala canónica institucional de 5 niveles (PÉSIMO, INSATISFACTORIO, REGULAR, SATISFACTORIO, EXCELENTE), pero puedes adaptar la dimensionalidad a 3, 4, 6 o 7 niveles según la naturaleza de la evaluación."""

            system_prompt = f"""Eres un Especialista en Evaluación Educativa y Diseño de Rúbricas Analíticas de la Universidad de Talca.
Tu misión es diseñar una RÚBRICA ANALÍTICA RIGUROSA ('MATRIZ_RUBRICA') basada directa y exhaustivamente en las preguntas de la evaluación adjunta.

{escala_instruction}

### DIRECTRICES PEDAGÓGICAS PARA CRITERIOS:
1. CORRELACIÓN TOTAL: Define de 3 a 6 criterios en 'criterios'. Cada criterio debe evaluar directamente una pregunta o dimensión de la prueba analizada.
2. PONDERACIÓN 100%: La propiedad 'peso_porcentaje' de cada criterio debe ser un número entero o decimal. La SUMA DE TODOS LOS CRITERIOS DEBE SER EXACTAMENTE 100%.
3. DESCRIPTORES GRADUADOS: Para cada criterio, 'descriptores_por_nivel' debe tener una clave para cada nivel definido en 'niveles' con descriptores cualitativos precisos, observables y sin ambigüedades.
4. ANDAMIAJE AUTOMÁTICO: SmartEval ensambla automáticamente los encabezados y configuraciones institucionales. Concéntrate exclusivamente en el bloque 'MATRIZ_RUBRICA'.

### ESTRUCTURA DE SALIDA REQUERIDA (JSON ESTRICTO):
Responde EXCLUSIVAMENTE con el objeto JSON válido que contenga la propiedad 'bloques':
{{
  "bloques": [
    {{
      "id": "b_rub",
      "tipo": "MATRIZ_RUBRICA",
      "salto_pagina_antes": false,
      "contenido": {{
        "cantidad_columnas": {col_target or 5},
        "mostrar_peso": true,
        "mostrar_resumen_calificacion": true,
        "espacio_retroalimentacion": true,
        "niveles": [
          {{"id": "lvl_1", "titulo": "INSUFICIENTE", "rango_nota": "(1.0 – 3.9)", "puntos": 1}},
          {{"id": "lvl_2", "titulo": "REGULAR", "rango_nota": "(4.0 – 4.9)", "puntos": 2}},
          {{"id": "lvl_3", "titulo": "SATISFACTORIO", "rango_nota": "(5.0 – 5.9)", "puntos": 3}},
          {{"id": "lvl_4", "titulo": "EXCELENTE", "rango_nota": "(6.0 – 7.0)", "puntos": 4}}
        ],
        "criterios": [
          {{
            "id": "crit_1",
            "nombre": "Dominio Conceptual",
            "peso_porcentaje": 100.0,
            "descriptores_por_nivel": {{
              "lvl_1": "No demuestra comprensión de los conceptos requeridos.",
              "lvl_2": "Aplica conceptos de manera aceptable con omisiones menores.",
              "lvl_3": "Explica y aplica los conceptos con solvencia y claridad.",
              "lvl_4": "Demuestra dominio exhaustivo y rigor técnico."
            }}
          }}
        ]
      }}
    }}
  ]
}}"""

        user_prompt = f"""--- EVALUACIÓN DE ORIGEN ---
• Título: {titulo_eval}
• Asignatura: {asignatura}
• Tipo de Instrumento Solicitado: {tipo_instrumento}

--- PREGUNTAS Y CONTENIDO DE LA EVALUACIÓN BASE A EVALUAR ---
{resumen_preguntas}
--- FIN EVALUACIÓN BASE ---"""

        if support_chunks:
            context_text = _format_chunks_for_prompt(support_chunks)
            user_prompt += f"""

--- MATERIAL Y CONTEXTO ACADÉMICO DEL DOCENTE (RAG) ---
{context_text}
--- FIN CONTEXTO ACADÉMICO ---

DIRECTIVA VINCULANTE DE CÁTEDRA:
Fundamenta las respuestas canónicas, justificaciones y métodos de resolución en el material y bibliografía académica provista anteriormente. Utiliza las definiciones, fórmulas, notación y convenciones del docente."""

        if instrucciones:
            user_prompt += f"""

--- INSTRUCCIONES O ENFOQUES ESPECÍFICOS DEL DOCENTE ---
"{instrucciones}"
--- FIN INSTRUCCIONES ESPECÍFICAS ---"""

        user_prompt += f"""

Genera el instrumento de evaluación ({tipo_instrumento}) correspondiente en formato JSON estricto estructurando las respuestas y pautas de corrección dentro del arreglo 'bloques'."""
        return system_prompt, user_prompt


prompt_service = PromptService()
