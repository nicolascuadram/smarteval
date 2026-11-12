import type { QrCornerPosition } from './database.types';

export type TipoPlantilla = 'PRUEBA' | 'RUBRICA' | 'PAUTA_COTEJO' | 'SOLUCIONARIO' | 'PERSONALIZADA';

export type TipoBloque =
    | 'ENCABEZADO_INSTITUCIONAL'
    | 'DATOS_ESTUDIANTE'
    | 'METADATOS_ACTIVIDAD'
    | 'INSTRUCCIONES_GENERALES'
    | 'SECCION_TITULO'
    | 'ITEM_PREGUNTA'
    | 'CODIGO_FUENTE'
    | 'IMAGEN_FIGURA'
    | 'MATRIZ_RUBRICA'
    | 'TABLA_LISTA_COTEJO'
    | 'TEXTO_LIBRE';

export interface EncabezadoInstitucionalPayload {
    institucion: string;
    facultad: string;
    carrera: string;
    asignatura: string;
    codigo_asignatura: string;
    docente: string;
    periodo: string;
    titulo_evaluacion: string;
    fecha: string;
    puntaje_total: string | number;
    exigencia: string;
    tiempo_estimado: string;
    mostrar_logo: boolean;
    logo_url?: string;
    alineacion_logo: 'izquierda' | 'centro';
}

export interface DatosEstudiantePayload {
    mostrar_seccion: boolean;
    mostrar_nombre: boolean;
    mostrar_rut: boolean;
    mostrar_matricula?: boolean;
    mostrar_numero_copia: boolean;
    mostrar_firma: boolean;
    texto_nombre_placeholder: string;
    etiqueta_seccion: string;
}

export interface MetadatosActividadPayload {
    objetivo: string;
    metodologia: string;
    herramientas: string;
    escala_evaluacion: string;
    canal_entrega: string;
}

export interface InstruccionesPayload {
    items: string[];
    mostrar_alerta_copia: boolean;
    texto_alerta_copia: string;
}

export interface SeccionTituloPayload {
    numero_seccion: string;
    titulo: string;
    puntaje_seccion: string;
    descripcion: string;
}

export interface SubIncisoPregunta {
    id: string;
    letra: string; // ej. "a", "b", "c"
    enunciado: string;
    puntaje: number | string;
    tipo_respuesta: 'LINEAS_PUNTEADAS' | 'CUADRO_TEXTO' | 'ESPACIO_LIBRE';
    cantidad_lineas: number;
}

export interface AlternativaPregunta {
    id: string;
    letra: string; // ej. "A", "B", "C", "D"
    texto: string;
    es_correcta?: boolean;
}

export interface ItemPreguntaPayload {
    numero: string;
    enunciado: string;
    puntaje: number | string;
    modalidad: 'DESARROLLO' | 'SELECCION_MULTIPLE' | 'SUB_INCISOS';
    tipo_respuesta: 'LINEAS_PUNTEADAS' | 'CUADRO_TEXTO' | 'ESPACIO_LIBRE';
    cantidad_lineas: number;
    opciones_alternativas: AlternativaPregunta[];
    sub_incisos: SubIncisoPregunta[];
}

export interface CodigoFuentePayload {
    lenguaje: string;
    titulo_archivo: string;
    codigo: string;
}

export interface ImagenFiguraPayload {
    url: string; // Base64 data URL o Storage URL
    epigrafe: string; // ej. "Figura 1. Diagrama preliminar de clases"
    ancho_porcentaje: number; // 40 a 100
    alineacion: 'centro' | 'izquierda' | 'derecha';
}

export interface NivelDesempeno {
    id: string;
    titulo: string; // ej. "PÉSIMO", "REGULAR", "EXCELENTE"
    rango_nota: string; // ej. "(1.0)", "(4.0 - 4.9)", "(6.0 - 7.0)"
    puntos?: number;
}

export interface CriterioRubrica {
    id: string;
    nombre: string;
    peso_porcentaje: number; // ej. 20 para 20%
    descriptores_por_nivel: Record<string, string>; // clave es nivelId
}

export interface MatrizRubricaPayload {
    cantidad_columnas?: number; // Rango de 3 a 7 columnas
    niveles: NivelDesempeno[];
    criterios: CriterioRubrica[];
    mostrar_peso: boolean;
    mostrar_resumen_calificacion: boolean;
    espacio_retroalimentacion: boolean;
}

export interface ItemCotejo {
    id: string;
    numero: number;
    indicador: string;
    puntaje_maximo: number;
    observaciones_default: string;
}

export interface TablaListaCotejoPayload {
    items: ItemCotejo[];
    mostrar_puntajes: boolean;
    mostrar_observaciones: boolean;
    mostrar_firma_evaluador: boolean;
}

export interface TextoLibrePayload {
    contenido: string;
    estilo: 'NORMAL' | 'DESTACADO' | 'CONSIDERACIONES' | 'ANEXO';
}

export type BloqueDocumento =
    | { id: string; tipo: 'ENCABEZADO_INSTITUCIONAL'; salto_pagina_antes?: boolean; contenido: EncabezadoInstitucionalPayload }
    | { id: string; tipo: 'DATOS_ESTUDIANTE'; salto_pagina_antes?: boolean; contenido: DatosEstudiantePayload }
    | { id: string; tipo: 'METADATOS_ACTIVIDAD'; salto_pagina_antes?: boolean; contenido: MetadatosActividadPayload }
    | { id: string; tipo: 'INSTRUCCIONES_GENERALES'; salto_pagina_antes?: boolean; contenido: InstruccionesPayload }
    | { id: string; tipo: 'SECCION_TITULO'; salto_pagina_antes?: boolean; contenido: SeccionTituloPayload }
    | { id: string; tipo: 'ITEM_PREGUNTA'; salto_pagina_antes?: boolean; contenido: ItemPreguntaPayload }
    | { id: string; tipo: 'CODIGO_FUENTE'; salto_pagina_antes?: boolean; contenido: CodigoFuentePayload }
    | { id: string; tipo: 'IMAGEN_FIGURA'; salto_pagina_antes?: boolean; contenido: ImagenFiguraPayload }
    | { id: string; tipo: 'MATRIZ_RUBRICA'; salto_pagina_antes?: boolean; contenido: MatrizRubricaPayload }
    | { id: string; tipo: 'TABLA_LISTA_COTEJO'; salto_pagina_antes?: boolean; contenido: TablaListaCotejoPayload }
    | { id: string; tipo: 'TEXTO_LIBRE'; salto_pagina_antes?: boolean; contenido: TextoLibrePayload };

export interface DocumentoPlantillaJSON {
    version: 1;
    tipo_plantilla: TipoPlantilla;
    titulo_documento: string;
    configuracion_global: {
        tamano_hoja: 'A4' | 'LETTER';
        margenes: 'NORMAL' | 'COMPACTO';
        tamano_fuente_base: 10 | 11 | 12;
        mostrar_numeracion_pagina: boolean;
        incluir_qr_evaluacion: boolean;
        posicion_qr: QrCornerPosition;
    };
    bloques: BloqueDocumento[];
}
