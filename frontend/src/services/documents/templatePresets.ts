import type {
    DocumentoPlantillaJSON,
    TipoPlantilla,
    EncabezadoInstitucionalPayload,
    DatosEstudiantePayload,
    InstruccionesPayload,
    SeccionTituloPayload,
    ItemPreguntaPayload,
    MatrizRubricaPayload,
    NivelDesempeno,
    TablaListaCotejoPayload,
} from '../../types/template.types';

export interface ContextoPlantilla {
    cursoNombre?: string;
    cursoCodigo?: string;
    cursoPeriodo?: string;
    docenteNombre?: string;
    evaluacionTitulo?: string;
    evaluacionTipo?: string;
    fechaInicio?: string;
    tituloDocumento?: string;
}

const generateId = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return 'b_' + Math.random().toString(36).substring(2, 11);
};

const formatDate = (dateStr?: string) => {
    if (!dateStr) return new Date().toLocaleDateString('es-CL');
    try {
        const d = new Date(dateStr);
        return isNaN(d.getTime()) ? new Date().toLocaleDateString('es-CL') : d.toLocaleDateString('es-CL');
    } catch {
        return new Date().toLocaleDateString('es-CL');
    }
};

export const crearPresetPrueba = (ctx: ContextoPlantilla): DocumentoPlantillaJSON => {
    const encabezado: EncabezadoInstitucionalPayload = {
        institucion: 'UNIVERSIDAD DE TALCA',
        facultad: 'Facultad de Ingeniería',
        carrera: 'Escuela de Ingeniería Civil en Computación',
        asignatura: ctx.cursoNombre || 'Asignatura',
        codigo_asignatura: ctx.cursoCodigo || '',
        docente: ctx.docenteNombre ? `Profesor: ${ctx.docenteNombre}` : 'Profesor Titular',
        periodo: ctx.cursoPeriodo || '2026',
        titulo_evaluacion: ctx.evaluacionTitulo ? ctx.evaluacionTitulo.toUpperCase() : 'CONTROL UNIDAD 1',
        fecha: formatDate(ctx.fechaInicio),
        puntaje_total: '6.0 puntos',
        exigencia: '60% para Nota 4.0',
        tiempo_estimado: '90 minutos',
        mostrar_logo: true,
        logo_url: '/img/logos/utalca-logo.png',
        alineacion_logo: 'centro',
    };

    const datosEstudiante: DatosEstudiantePayload = {
        mostrar_seccion: true,
        mostrar_nombre: true,
        mostrar_rut: true,
        mostrar_matricula: false,
        mostrar_numero_copia: true,
        mostrar_firma: false,
        texto_nombre_placeholder: 'NOMBRE (NO LLENAR):',
        etiqueta_seccion: 'SECCION:',
    };

    const instrucciones: InstruccionesPayload = {
        items: [
            'Lea atentamente cada enunciado antes de responder.',
            'Dispone de 90 minutos para el desarrollo de esta evaluación.',
            'No se permite el uso de teléfonos celulares ni dispositivos de comunicación.',
            'Escriba con letra clara y legible utilizando lápiz pasta azul o negro.',
        ],
        mostrar_alerta_copia: true,
        texto_alerta_copia: 'Cualquier conducta contraria a la integridad académica será sancionada según el reglamento universitario.',
    };

    const seccion1: SeccionTituloPayload = {
        numero_seccion: '1',
        titulo: 'Preguntas Conceptuales y de Desarrollo',
        puntaje_seccion: '3.0 puntos',
        descripcion: 'Responda justificando técnicamente sus afirmaciones en el espacio asignado.',
    };

    const pregunta1: ItemPreguntaPayload = {
        numero: '1',
        enunciado: 'Dado el caso de estudio propuesto, identifique y analice los componentes principales:',
        puntaje: '1.5 puntos',
        modalidad: 'SUB_INCISOS',
        tipo_respuesta: 'LINEAS_PUNTEADAS',
        cantidad_lineas: 3,
        opciones_alternativas: [],
        sub_incisos: [
            {
                id: generateId(),
                letra: 'a',
                enunciado: '(0.4 puntos) Indique el grado de cohesión que presenta el módulo y justifique su respuesta:',
                puntaje: '0.4 puntos',
                tipo_respuesta: 'LINEAS_PUNTEADAS',
                cantidad_lineas: 3,
            },
            {
                id: generateId(),
                letra: 'b',
                enunciado: '(1.1 puntos) Describa la solución propuesta para desacoplar el componente y dibuje o describa la nueva estructura:',
                puntaje: '1.1 puntos',
                tipo_respuesta: 'CUADRO_TEXTO',
                cantidad_lineas: 5,
            },
        ],
    };

    const seccion2: SeccionTituloPayload = {
        numero_seccion: '2',
        titulo: 'Preguntas de Selección Múltiple',
        puntaje_seccion: '3.0 puntos',
        descripcion: 'Marque con una X la alternativa que considere correcta. Cada respuesta incorrecta no descuenta puntaje.',
    };

    const pregunta2: ItemPreguntaPayload = {
        numero: '2',
        enunciado: '¿Cuál de las siguientes afirmaciones describe mejor el principio de alta cohesión en el diseño orientado a objetos?',
        puntaje: '1.5 puntos',
        modalidad: 'SELECCION_MULTIPLE',
        tipo_respuesta: 'CUADRO_TEXTO',
        cantidad_lineas: 0,
        opciones_alternativas: [
            { id: generateId(), letra: 'A', texto: 'Un módulo debe tener múltiples responsabilidades distribuidas entre capas de persistencia.' },
            { id: generateId(), letra: 'B', texto: 'Los elementos que forman parte de un módulo deben estar estrechamente relacionados con una única responsabilidad bien definida.', es_correcta: true },
            { id: generateId(), letra: 'C', texto: 'Las clases deben depender directamente de implementaciones concretas para evitar indirecciones.' },
            { id: generateId(), letra: 'D', texto: 'El grado en que un módulo conoce los detalles internos de otros componentes adyacentes.' },
        ],
        sub_incisos: [],
    };

    return {
        version: 1,
        tipo_plantilla: 'PRUEBA',
        titulo_documento: ctx.tituloDocumento || 'Nueva Prueba',
        configuracion_global: {
            tamano_hoja: 'A4',
            margenes: 'NORMAL',
            tamano_fuente_base: 10,
            mostrar_numeracion_pagina: true,
            incluir_qr_evaluacion: false,
            posicion_qr: 'TOP_RIGHT',
        },
        bloques: [
            { id: generateId(), tipo: 'ENCABEZADO_INSTITUCIONAL', contenido: encabezado },
            { id: generateId(), tipo: 'DATOS_ESTUDIANTE', contenido: datosEstudiante },
            { id: generateId(), tipo: 'INSTRUCCIONES_GENERALES', contenido: instrucciones },
            { id: generateId(), tipo: 'SECCION_TITULO', contenido: seccion1 },
            { id: generateId(), tipo: 'ITEM_PREGUNTA', contenido: pregunta1 },
            { id: generateId(), tipo: 'SECCION_TITULO', contenido: seccion2 },
            { id: generateId(), tipo: 'ITEM_PREGUNTA', contenido: pregunta2 },
        ],
    };
};

export const obtenerNivelesPorDefecto = (cantidad: number = 5): NivelDesempeno[] => {
    const num = Math.min(Math.max(Math.round(cantidad) || 5, 3), 7);
    switch (num) {
        case 3:
            return [
                { id: generateId(), titulo: 'INSUFICIENTE', rango_nota: '(1.0 – 3.9)', puntos: 1 },
                { id: generateId(), titulo: 'ACEPTABLE', rango_nota: '(4.0 – 5.9)', puntos: 2 },
                { id: generateId(), titulo: 'SOBRESALIENTE', rango_nota: '(6.0 – 7.0)', puntos: 3 },
            ];
        case 4:
            return [
                { id: generateId(), titulo: 'INICIAL', rango_nota: '(1.0 – 3.9)', puntos: 1 },
                { id: generateId(), titulo: 'BÁSICO', rango_nota: '(4.0 – 4.9)', puntos: 2 },
                { id: generateId(), titulo: 'COMPETENTE', rango_nota: '(5.0 – 5.9)', puntos: 3 },
                { id: generateId(), titulo: 'AVANZADO', rango_nota: '(6.0 – 7.0)', puntos: 4 },
            ];
        case 6:
            return [
                { id: generateId(), titulo: 'MUY DEFICIENTE', rango_nota: '(1.0 – 1.9)', puntos: 1 },
                { id: generateId(), titulo: 'DEFICIENTE', rango_nota: '(2.0 – 3.9)', puntos: 2 },
                { id: generateId(), titulo: 'ACEPTABLE', rango_nota: '(4.0 – 4.9)', puntos: 3 },
                { id: generateId(), titulo: 'BUENO', rango_nota: '(5.0 – 5.9)', puntos: 4 },
                { id: generateId(), titulo: 'MUY BUENO', rango_nota: '(6.0 – 6.5)', puntos: 5 },
                { id: generateId(), titulo: 'EXCELENTE', rango_nota: '(6.6 – 7.0)', puntos: 6 },
            ];
        case 7:
            return [
                { id: generateId(), titulo: 'PÉSIMO', rango_nota: '(1.0)', puntos: 1 },
                { id: generateId(), titulo: 'MUY INSATISFACTORIO', rango_nota: '(2.0 – 2.9)', puntos: 2 },
                { id: generateId(), titulo: 'INSATISFACTORIO', rango_nota: '(3.0 – 3.9)', puntos: 3 },
                { id: generateId(), titulo: 'REGULAR', rango_nota: '(4.0 – 4.9)', puntos: 4 },
                { id: generateId(), titulo: 'BUENO', rango_nota: '(5.0 – 5.9)', puntos: 5 },
                { id: generateId(), titulo: 'MUY BUENO', rango_nota: '(6.0 – 6.5)', puntos: 6 },
                { id: generateId(), titulo: 'EXCELENTE', rango_nota: '(6.6 – 7.0)', puntos: 7 },
            ];
        case 5:
        default:
            return [
                { id: generateId(), titulo: 'PÉSIMO', rango_nota: '(1.0)', puntos: 1 },
                { id: generateId(), titulo: 'INSATISFACTORIO', rango_nota: '(2.0 – 3.9)', puntos: 2 },
                { id: generateId(), titulo: 'REGULAR', rango_nota: '(4.0 – 4.9)', puntos: 3 },
                { id: generateId(), titulo: 'SATISFACTORIO', rango_nota: '(5.0 – 5.9)', puntos: 4 },
                { id: generateId(), titulo: 'EXCELENTE', rango_nota: '(6.0 – 7.0)', puntos: 5 },
            ];
    }
};

export const crearPresetRubrica = (ctx: ContextoPlantilla): DocumentoPlantillaJSON => {
    const encabezado: EncabezadoInstitucionalPayload = {
        institucion: 'UNIVERSIDAD DE TALCA',
        facultad: 'Facultad de Ingeniería',
        carrera: 'Escuela de Ingeniería Civil en Computación',
        asignatura: ctx.cursoNombre || 'Asignatura',
        codigo_asignatura: ctx.cursoCodigo || '',
        docente: ctx.docenteNombre ? `Profesor: ${ctx.docenteNombre}` : 'Profesor Titular',
        periodo: ctx.cursoPeriodo || '2026',
        titulo_evaluacion: `RÚBRICA DE EVALUACIÓN: ${(ctx.evaluacionTitulo || 'LABORATORIO').toUpperCase()}`,
        fecha: formatDate(ctx.fechaInicio),
        puntaje_total: '100%',
        exigencia: 'Escala de 1.0 a 7.0',
        tiempo_estimado: 'Entrega según cronograma',
        mostrar_logo: true,
        logo_url: '/img/logos/utalca-logo.png',
        alineacion_logo: 'centro',
    };

    const instrucciones: InstruccionesPayload = {
        items: [
            'El presente instrumento establece los criterios y descriptores con los que se calificará el trabajo entregado.',
            'La nota final se calculará según la escala de 1.0 a 7.0 con un 60% de exigencia para la nota mínima de aprobación (4.0).',
            'Cualquier copia total o parcial será calificada con nota 1.0 y sancionada según reglamento institucional.',
        ],
        mostrar_alerta_copia: true,
        texto_alerta_copia: 'Los alumnos que no entreguen o no asistan a la presentación tendrán nota 1.0.',
    };

    const nivel1Id = generateId();
    const nivel2Id = generateId();
    const nivel3Id = generateId();
    const nivel4Id = generateId();
    const nivel5Id = generateId();

    const matriz: MatrizRubricaPayload = {
        cantidad_columnas: 5,
        mostrar_peso: true,
        mostrar_resumen_calificacion: true,
        espacio_retroalimentacion: true,
        niveles: [
            { id: nivel1Id, titulo: 'PÉSIMO', rango_nota: '(1.0)', puntos: 1 },
            { id: nivel2Id, titulo: 'INSATISFACTORIO', rango_nota: '(2.0 – 3.9)', puntos: 2 },
            { id: nivel3Id, titulo: 'REGULAR', rango_nota: '(4.0 – 4.9)', puntos: 3 },
            { id: nivel4Id, titulo: 'SATISFACTORIO', rango_nota: '(5.0 – 5.9)', puntos: 4 },
            { id: nivel5Id, titulo: 'EXCELENTE', rango_nota: '(6.0 – 7.0)', puntos: 5 },
        ],
        criterios: [
            {
                id: generateId(),
                nombre: 'Conceptos fundamentales',
                peso_porcentaje: 20,
                descriptores_por_nivel: {
                    [nivel1Id]: 'No considera los conceptos fundamentales que permiten resolver el problema.',
                    [nivel2Id]: 'Considera conceptos erróneos o irrelevantes para la solución.',
                    [nivel3Id]: 'Aplica algunos conceptos fundamentales pero con vacíos conceptuales notorios.',
                    [nivel4Id]: 'Aplica adecuadamente la mayoría de los conceptos fundamentales requeridos.',
                    [nivel5Id]: 'Demuestra dominio cabal y riguroso de todos los conceptos fundamentales.',
                },
            },
            {
                id: generateId(),
                nombre: 'Diseño e Implementación Técnica',
                peso_porcentaje: 40,
                descriptores_por_nivel: {
                    [nivel1Id]: 'No implementa la solución o presenta fallas estructurales críticas.',
                    [nivel2Id]: 'Implementación incompleta o con errores severos de arquitectura.',
                    [nivel3Id]: 'Cumple con los requisitos mínimos pero con baja modularidad y legibilidad.',
                    [nivel4Id]: 'Solución funcional, modular y bien estructurada en la gran mayoría de aspectos.',
                    [nivel5Id]: 'Implementación sobresaliente, robusta, altamente modular y documentada.',
                },
            },
            {
                id: generateId(),
                nombre: 'Metodología y Análisis de Resultados',
                peso_porcentaje: 20,
                descriptores_por_nivel: {
                    [nivel1Id]: 'No presenta análisis ni justificación metodológica.',
                    [nivel2Id]: 'Análisis superficial con conclusiones desconectadas de los resultados.',
                    [nivel3Id]: 'Análisis descriptivo con justificaciones básicas pero suficientes.',
                    [nivel4Id]: 'Análisis crítico riguroso, interpretando los resultados con claridad.',
                    [nivel5Id]: 'Análisis exhaustivo, justificado y con discusión profunda de alternativas.',
                },
            },
            {
                id: generateId(),
                nombre: 'Calidad de Presentación y Estructura',
                peso_porcentaje: 20,
                descriptores_por_nivel: {
                    [nivel1Id]: 'Presentación descuidada, confusa y sin seguir el formato institucional.',
                    [nivel2Id]: 'Formato deficiente con errores frecuentes de redacción o diagramación.',
                    [nivel3Id]: 'Estructura adecuada con formato legible y organización estándar.',
                    [nivel4Id]: 'Excelente presentación, redacción fluida y diagramas claros y legibles.',
                    [nivel5Id]: 'Presentación impecable, profesional, armónica y sintética.',
                },
            },
        ],
    };

    return {
        version: 1,
        tipo_plantilla: 'RUBRICA',
        titulo_documento: ctx.tituloDocumento || 'Nueva Rúbrica',
        configuracion_global: {
            tamano_hoja: 'A4',
            margenes: 'COMPACTO',
            tamano_fuente_base: 10,
            mostrar_numeracion_pagina: true,
            incluir_qr_evaluacion: false,
            posicion_qr: 'TOP_RIGHT',
        },
        bloques: [
            { id: generateId(), tipo: 'ENCABEZADO_INSTITUCIONAL', contenido: encabezado },
            { id: generateId(), tipo: 'INSTRUCCIONES_GENERALES', contenido: instrucciones },
            { id: generateId(), tipo: 'MATRIZ_RUBRICA', contenido: matriz },
        ],
    };
};

export const crearPresetPautaCotejo = (ctx: ContextoPlantilla): DocumentoPlantillaJSON => {
    const encabezado: EncabezadoInstitucionalPayload = {
        institucion: 'UNIVERSIDAD DE TALCA',
        facultad: 'Facultad de Ingeniería',
        carrera: 'Escuela de Ingeniería Civil en Computación',
        asignatura: ctx.cursoNombre || 'Asignatura',
        codigo_asignatura: ctx.cursoCodigo || '',
        docente: ctx.docenteNombre ? `Profesor: ${ctx.docenteNombre}` : 'Profesor Titular',
        periodo: ctx.cursoPeriodo || '2026',
        titulo_evaluacion: `PAUTA DE COTEJO: ${(ctx.evaluacionTitulo || 'ENTREGABLE').toUpperCase()}`,
        fecha: formatDate(ctx.fechaInicio),
        puntaje_total: '10 puntos',
        exigencia: 'Escala 1.0 a 7.0 (60% aprobación = 6.0 pts)',
        tiempo_estimado: 'Revisión en sesión de laboratorio',
        mostrar_logo: true,
        logo_url: '/img/logos/utalca-logo.png',
        alineacion_logo: 'centro',
    };

    const datosEstudiante: DatosEstudiantePayload = {
        mostrar_seccion: true,
        mostrar_nombre: true,
        mostrar_rut: true,
        mostrar_matricula: false,
        mostrar_numero_copia: false,
        mostrar_firma: false,
        texto_nombre_placeholder: 'ESTUDIANTE / GRUPO:',
        etiqueta_seccion: 'GRUPO / SECCIÓN:',
    };

    const tablaCotejo: TablaListaCotejoPayload = {
        mostrar_puntajes: true,
        mostrar_observaciones: true,
        mostrar_firma_evaluador: true,
        items: [
            { id: generateId(), numero: 1, indicador: 'Cumple con el formato de entrega solicitado (repositorio digital, PDF o ZIP).', puntaje_maximo: 2, observaciones_default: '' },
            { id: generateId(), numero: 2, indicador: 'La solución compila y ejecuta sin arrojar excepciones en tiempo de ejecución.', puntaje_maximo: 2, observaciones_default: '' },
            { id: generateId(), numero: 3, indicador: 'Implementa todos los requerimientos funcionales solicitados en el enunciado.', puntaje_maximo: 3, observaciones_default: '' },
            { id: generateId(), numero: 4, indicador: 'El código fuente se encuentra debidamente modularizado y documentado.', puntaje_maximo: 2, observaciones_default: '' },
            { id: generateId(), numero: 5, indicador: 'Entrega en el plazo establecido a través de la plataforma indicada.', puntaje_maximo: 1, observaciones_default: '' },
        ],
    };

    return {
        version: 1,
        tipo_plantilla: 'PAUTA_COTEJO',
        titulo_documento: ctx.tituloDocumento || 'Nueva Pauta',
        configuracion_global: {
            tamano_hoja: 'A4',
            margenes: 'NORMAL',
            tamano_fuente_base: 10,
            mostrar_numeracion_pagina: true,
            incluir_qr_evaluacion: false,
            posicion_qr: 'TOP_RIGHT',
        },
        bloques: [
            { id: generateId(), tipo: 'ENCABEZADO_INSTITUCIONAL', contenido: encabezado },
            { id: generateId(), tipo: 'DATOS_ESTUDIANTE', contenido: datosEstudiante },
            { id: generateId(), tipo: 'TABLA_LISTA_COTEJO', contenido: tablaCotejo },
        ],
    };
};

export const crearPresetSolucionario = (ctx: ContextoPlantilla): DocumentoPlantillaJSON => {
    const encabezado: EncabezadoInstitucionalPayload = {
        institucion: 'UNIVERSIDAD DE TALCA',
        facultad: 'Facultad de Ingeniería',
        carrera: 'Escuela de Ingeniería Civil en Computación',
        asignatura: ctx.cursoNombre || 'Asignatura',
        codigo_asignatura: ctx.cursoCodigo || '',
        docente: ctx.docenteNombre ? `Profesor: ${ctx.docenteNombre}` : 'Profesor Titular',
        periodo: ctx.cursoPeriodo || '2026',
        titulo_evaluacion: 'SOLUCIONARIO Y PAUTA DE CORRECCIÓN',
        fecha: formatDate(ctx.fechaInicio),
        puntaje_total: '10.0 puntos',
        exigencia: 'Pauta de corrección oficial',
        tiempo_estimado: 'Uso docente y ayudantes',
        mostrar_logo: true,
        logo_url: '/img/logos/utalca-logo.png',
        alineacion_logo: 'centro',
    };

    const instrucciones: InstruccionesPayload = {
        items: [
            'El presente documento contiene las soluciones modelo y pauta de corrección oficial para la evaluación.',
            'Para preguntas de alternativas, se indica la opción correcta y su debida justificación conceptual.',
            'Para preguntas de desarrollo y código, se detallan los pasos de resolución y criterios para asignación de puntaje parcial.',
            'Material de uso exclusivo para el equipo docente y ayudantes de cátedra.',
        ],
        mostrar_alerta_copia: false,
        texto_alerta_copia: 'Material confidencial para uso exclusivo del cuerpo docente.',
    };

    const seccion1: SeccionTituloPayload = {
        numero_seccion: '1',
        titulo: 'Solución de Preguntas Conceptuales y Desarrollo',
        puntaje_seccion: '5.0 puntos',
        descripcion: 'Respuestas modelo y desglose de criterios para asignación de puntaje parcial.',
    };

    const pregunta1: ItemPreguntaPayload = {
        numero: '1',
        enunciado: 'Explique la diferencia entre cohesión y acoplamiento en el diseño de software y su impacto en la mantenibilidad.',
        puntaje: '5.0 puntos',
        modalidad: 'DESARROLLO',
        tipo_respuesta: 'LINEAS_PUNTEADAS',
        cantidad_lineas: 0,
        opciones_alternativas: [],
        sub_incisos: [],
    };

    const respuesta1 = {
        contenido:
            '**Respuesta Modelo:**\nLa cohesión representa el grado de relación y enfoque que tienen las responsabilidades de un módulo hacia un único objetivo bien definido. El acoplamiento mide el nivel de interdependencia entre distintos módulos.\n\n**Criterios de Corrección y Puntaje Parcial:**\n- Definición precisa de cohesión: 2.0 ptos.\n- Definición precisa de acoplamiento: 2.0 ptos.\n- Explicación del impacto en mantenibilidad: 1.0 pto.',
        estilo: 'DESTACADO' as const,
    };

    const seccion2: SeccionTituloPayload = {
        numero_seccion: '2',
        titulo: 'Solución de Implementación y Algoritmos',
        puntaje_seccion: '5.0 puntos',
        descripcion: 'Solución en código fuente de referencia y casos de prueba.',
    };

    const pregunta2: ItemPreguntaPayload = {
        numero: '2',
        enunciado: 'Implemente una función en Python para verificar si un árbol binario cumple con la propiedad de Árbol Binario de Búsqueda (BST).',
        puntaje: '5.0 puntos',
        modalidad: 'DESARROLLO',
        tipo_respuesta: 'LINEAS_PUNTEADAS',
        cantidad_lineas: 0,
        opciones_alternativas: [],
        sub_incisos: [],
    };

    const codigo2 = {
        lenguaje: 'python',
        titulo_archivo: 'es_bst_valido.py',
        codigo:
            'def es_bst_valido(raiz, minimo=float("-inf"), maximo=float("inf")):\n    if raiz is None:\n        return True\n    if not (minimo < raiz.val < maximo):\n        return False\n    return (\n        es_bst_valido(raiz.izq, minimo, raiz.val) and\n        es_bst_valido(raiz.der, raiz.val, maximo)\n    )',
    };

    const respuesta2 = {
        contenido:
            '**Criterios de Corrección y Puntaje Parcial:**\n- Caso base correcto (nodo nulo): 1.0 pto.\n- Validación estricta de límites mínimo y máximo: 2.0 ptos.\n- Llamadas recursivas actualizando cotas superior e inferior: 1.5 ptos.\n- Eficiencia O(N) en tiempo y claridad de sintaxis: 0.5 ptos.',
        estilo: 'DESTACADO' as const,
    };

    return {
        version: 1,
        tipo_plantilla: 'SOLUCIONARIO',
        titulo_documento: ctx.tituloDocumento || 'Solucionario Oficial y Pauta de Corrección',
        configuracion_global: {
            tamano_hoja: 'A4',
            margenes: 'NORMAL',
            tamano_fuente_base: 10,
            mostrar_numeracion_pagina: true,
            incluir_qr_evaluacion: false,
            posicion_qr: 'TOP_RIGHT',
        },
        bloques: [
            { id: generateId(), tipo: 'ENCABEZADO_INSTITUCIONAL', contenido: encabezado },
            { id: generateId(), tipo: 'INSTRUCCIONES_GENERALES', contenido: instrucciones },
            { id: generateId(), tipo: 'SECCION_TITULO', contenido: seccion1 },
            { id: generateId(), tipo: 'ITEM_PREGUNTA', contenido: pregunta1 },
            { id: generateId(), tipo: 'TEXTO_LIBRE', contenido: respuesta1 },
            { id: generateId(), tipo: 'SECCION_TITULO', contenido: seccion2 },
            { id: generateId(), tipo: 'ITEM_PREGUNTA', contenido: pregunta2 },
            { id: generateId(), tipo: 'CODIGO_FUENTE', contenido: codigo2 },
            { id: generateId(), tipo: 'TEXTO_LIBRE', contenido: respuesta2 },
        ],
    };
};

export const crearDocumentoPorTipo = (
    tipo: TipoPlantilla,
    contexto: ContextoPlantilla,
    tituloPersonalizado?: string
): DocumentoPlantillaJSON => {
    const ctxFinal: ContextoPlantilla = {
        ...contexto,
        tituloDocumento: tituloPersonalizado || contexto.tituloDocumento,
    };

    switch (tipo) {
        case 'PRUEBA':
            return crearPresetPrueba(ctxFinal);
        case 'RUBRICA':
            return crearPresetRubrica(ctxFinal);
        case 'PAUTA_COTEJO':
            return crearPresetPautaCotejo(ctxFinal);
        case 'SOLUCIONARIO':
            return crearPresetSolucionario(ctxFinal);
        default:
            return crearPresetPrueba(ctxFinal);
    }
};
