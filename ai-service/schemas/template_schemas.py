import uuid
from typing import Annotated, Dict, List, Literal, Optional, Union
from pydantic import BaseModel, Field


def generate_block_id() -> str:
    return f"b_{uuid.uuid4().hex[:8]}"


# =========================================================================
# TIPOS BÁSICOS Y ENUMS
# =========================================================================
TipoPlantilla = Literal["PRUEBA", "RUBRICA", "PAUTA_COTEJO", "PERSONALIZADA"]

TipoBloque = Literal[
    "ENCABEZADO_INSTITUCIONAL",
    "DATOS_ESTUDIANTE",
    "METADATOS_ACTIVIDAD",
    "INSTRUCCIONES_GENERALES",
    "SECCION_TITULO",
    "ITEM_PREGUNTA",
    "CODIGO_FUENTE",
    "IMAGEN_FIGURA",
    "MATRIZ_RUBRICA",
    "TABLA_LISTA_COTEJO",
    "TEXTO_LIBRE",
]

QrCornerPosition = Literal["TOP_RIGHT", "TOP_LEFT", "BOTTOM_RIGHT", "BOTTOM_LEFT"]
TamanoHoja = Literal["A4", "LETTER"]
Margenes = Literal["NORMAL", "COMPACTO"]
TamanoFuenteBase = Literal[10, 11, 12]
ModalidadPregunta = Literal["DESARROLLO", "SELECCION_MULTIPLE", "SUB_INCISOS"]
TipoRespuesta = Literal["LINEAS_PUNTEADAS", "CUADRO_TEXTO", "ESPACIO_LIBRE"]
EstiloTextoLibre = Literal["NORMAL", "DESTACADO", "CONSIDERACIONES", "ANEXO"]


# =========================================================================
# PAYLOADS DE CADA BLOQUE
# =========================================================================
class EncabezadoInstitucionalPayload(BaseModel):
    institucion: str = "UNIVERSIDAD DE TALCA"
    facultad: str = "Facultad de Ingeniería"
    carrera: str = "Escuela de Ingeniería Civil en Computación"
    asignatura: str = "Asignatura"
    codigo_asignatura: str = ""
    docente: str = "Profesor Titular"
    periodo: str = "2026"
    titulo_evaluacion: str = "EVALUACIÓN"
    fecha: str = ""
    puntaje_total: Union[str, float, int] = "6.0 puntos"
    exigencia: str = "60% para Nota 4.0"
    tiempo_estimado: str = "90 minutos"
    mostrar_logo: bool = True
    logo_url: Optional[str] = "/img/logos/utalca-logo.png"
    alineacion_logo: Literal["izquierda", "centro"] = "centro"


class DatosEstudiantePayload(BaseModel):
    mostrar_seccion: bool = True
    mostrar_nombre: bool = True
    mostrar_rut: bool = True
    mostrar_numero_copia: bool = True
    mostrar_firma: bool = False
    texto_nombre_placeholder: str = "NOMBRE (NO LLENAR):"
    etiqueta_seccion: str = "SECCION:"


class MetadatosActividadPayload(BaseModel):
    objetivo: str = ""
    metodologia: str = ""
    herramientas: str = ""
    escala_evaluacion: str = "1.0 a 7.0"
    canal_entrega: str = "Presencial / Plataforma"


class InstruccionesPayload(BaseModel):
    items: List[str] = Field(default_factory=list)
    mostrar_alerta_copia: bool = True
    texto_alerta_copia: str = (
        "Cualquier conducta contraria a la integridad académica será sancionada según el reglamento universitario."
    )


class SeccionTituloPayload(BaseModel):
    numero_seccion: str = "1"
    titulo: str
    puntaje_seccion: str = ""
    descripcion: str = ""


class SubIncisoPregunta(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    letra: str = "a"
    enunciado: str
    puntaje: Union[str, float, int] = "1.0"
    tipo_respuesta: TipoRespuesta = "LINEAS_PUNTEADAS"
    cantidad_lineas: int = 3


class AlternativaPregunta(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    letra: str = "A"
    texto: str
    es_correcta: Optional[bool] = None


class ItemPreguntaPayload(BaseModel):
    numero: str = "1"
    enunciado: str
    puntaje: Union[str, float, int] = "1.0"
    modalidad: ModalidadPregunta = "DESARROLLO"
    tipo_respuesta: TipoRespuesta = "LINEAS_PUNTEADAS"
    cantidad_lineas: int = 4
    opciones_alternativas: List[AlternativaPregunta] = Field(default_factory=list)
    sub_incisos: List[SubIncisoPregunta] = Field(default_factory=list)


class CodigoFuentePayload(BaseModel):
    lenguaje: str = "python"
    titulo_archivo: str = ""
    codigo: str


class ImagenFiguraPayload(BaseModel):
    url: str = ""
    epigrafe: str = ""
    ancho_porcentaje: int = 80
    alineacion: Literal["centro", "izquierda", "derecha"] = "centro"


class NivelDesempeno(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    titulo: str  # ej: "PÉSIMO", "REGULAR", "EXCELENTE"
    rango_nota: str  # ej: "(1.0)", "(4.0 – 4.9)", "(6.0 – 7.0)"
    puntos: Optional[float] = None


class CriterioRubrica(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    nombre: str
    peso_porcentaje: float = 20.0  # Suma total de criterios debe ser 100%
    descriptores_por_nivel: Dict[str, str] = Field(
        default_factory=dict, description="Diccionario clave nivel_id -> descriptor cualitativo"
    )


class MatrizRubricaPayload(BaseModel):
    niveles: List[NivelDesempeno] = Field(default_factory=list)
    criterios: List[CriterioRubrica] = Field(default_factory=list)
    mostrar_peso: bool = True
    mostrar_resumen_calificacion: bool = True
    espacio_retroalimentacion: bool = True


class ItemCotejo(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    numero: int = 1
    indicador: str
    puntaje_maximo: float = 1.0
    observaciones_default: str = ""


class TablaListaCotejoPayload(BaseModel):
    items: List[ItemCotejo] = Field(default_factory=list)
    mostrar_puntajes: bool = True
    mostrar_observaciones: bool = True
    mostrar_firma_evaluador: bool = False


class TextoLibrePayload(BaseModel):
    contenido: str
    estilo: EstiloTextoLibre = "NORMAL"


# =========================================================================
# MODELOS DE BLOQUE INDIVIDUALES (PARA UNIÓN DISCRIMINADA)
# =========================================================================
class BloqueEncabezado(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    tipo: Literal["ENCABEZADO_INSTITUCIONAL"] = "ENCABEZADO_INSTITUCIONAL"
    salto_pagina_antes: bool = False
    contenido: EncabezadoInstitucionalPayload


class BloqueDatosEstudiante(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    tipo: Literal["DATOS_ESTUDIANTE"] = "DATOS_ESTUDIANTE"
    salto_pagina_antes: bool = False
    contenido: DatosEstudiantePayload


class BloqueMetadatosActividad(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    tipo: Literal["METADATOS_ACTIVIDAD"] = "METADATOS_ACTIVIDAD"
    salto_pagina_antes: bool = False
    contenido: MetadatosActividadPayload


class BloqueInstrucciones(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    tipo: Literal["INSTRUCCIONES_GENERALES"] = "INSTRUCCIONES_GENERALES"
    salto_pagina_antes: bool = False
    contenido: InstruccionesPayload


class BloqueSeccionTitulo(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    tipo: Literal["SECCION_TITULO"] = "SECCION_TITULO"
    salto_pagina_antes: bool = False
    contenido: SeccionTituloPayload


class BloqueItemPregunta(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    tipo: Literal["ITEM_PREGUNTA"] = "ITEM_PREGUNTA"
    salto_pagina_antes: bool = False
    contenido: ItemPreguntaPayload


class BloqueCodigoFuente(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    tipo: Literal["CODIGO_FUENTE"] = "CODIGO_FUENTE"
    salto_pagina_antes: bool = False
    contenido: CodigoFuentePayload


class BloqueImagenFigura(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    tipo: Literal["IMAGEN_FIGURA"] = "IMAGEN_FIGURA"
    salto_pagina_antes: bool = False
    contenido: ImagenFiguraPayload


class BloqueMatrizRubrica(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    tipo: Literal["MATRIZ_RUBRICA"] = "MATRIZ_RUBRICA"
    salto_pagina_antes: bool = False
    contenido: MatrizRubricaPayload


class BloqueTablaListaCotejo(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    tipo: Literal["TABLA_LISTA_COTEJO"] = "TABLA_LISTA_COTEJO"
    salto_pagina_antes: bool = False
    contenido: TablaListaCotejoPayload


class BloqueTextoLibre(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    tipo: Literal["TEXTO_LIBRE"] = "TEXTO_LIBRE"
    salto_pagina_antes: bool = False
    contenido: TextoLibrePayload


# Unión discriminada completa (Cubre los 11 tipos de bloques)
BloqueDocumento = Annotated[
    Union[
        BloqueEncabezado,
        BloqueDatosEstudiante,
        BloqueMetadatosActividad,
        BloqueInstrucciones,
        BloqueSeccionTitulo,
        BloqueItemPregunta,
        BloqueCodigoFuente,
        BloqueImagenFigura,
        BloqueMatrizRubrica,
        BloqueTablaListaCotejo,
        BloqueTextoLibre,
    ],
    Field(discriminator="tipo"),
]


# =========================================================================
# SUB-UNIONES ESPECIALIZADAS PARA GENERACIÓN (EVITAN ALUCINACIONES)
# =========================================================================
BloquePrueba = Annotated[
    Union[
        BloqueEncabezado,
        BloqueDatosEstudiante,
        BloqueMetadatosActividad,
        BloqueInstrucciones,
        BloqueSeccionTitulo,
        BloqueItemPregunta,
        BloqueCodigoFuente,
        BloqueImagenFigura,
        BloqueTextoLibre,
    ],
    Field(discriminator="tipo"),
]

BloqueRubrica = Annotated[
    Union[
        BloqueEncabezado,
        BloqueMetadatosActividad,
        BloqueInstrucciones,
        BloqueMatrizRubrica,
        BloqueTextoLibre,
    ],
    Field(discriminator="tipo"),
]

BloquePautaCotejo = Annotated[
    Union[
        BloqueEncabezado,
        BloqueMetadatosActividad,
        BloqueInstrucciones,
        BloqueTablaListaCotejo,
        BloqueTextoLibre,
    ],
    Field(discriminator="tipo"),
]


# =========================================================================
# CONFIGURACIÓN GLOBAL Y ESTRUCTURA RAÍZ
# =========================================================================
class ConfiguracionGlobal(BaseModel):
    tamano_hoja: TamanoHoja = "LETTER"
    margenes: Margenes = "NORMAL"
    tamano_fuente_base: TamanoFuenteBase = 11
    mostrar_numeracion_pagina: bool = True
    incluir_qr_evaluacion: bool = False
    posicion_qr: QrCornerPosition = "TOP_RIGHT"


class DocumentoPlantillaJSON(BaseModel):
    """
    Estructura raíz canónica de un documento de evaluación o instrumento.
    Espejo 100% fiel de DocumentoPlantillaJSON en frontend/src/types/template.types.ts
    """
    version: Literal[1] = 1
    tipo_plantilla: TipoPlantilla
    titulo_documento: str
    configuracion_global: ConfiguracionGlobal = Field(default_factory=ConfiguracionGlobal)
    bloques: List[BloqueDocumento] = Field(default_factory=list)


# Modelos especializados para forzar Structured Outputs estrictos por tipo de documento
class DocumentoPruebaJSON(BaseModel):
    version: Literal[1] = 1
    tipo_plantilla: Literal["PRUEBA"] = "PRUEBA"
    titulo_documento: str
    configuracion_global: ConfiguracionGlobal = Field(default_factory=ConfiguracionGlobal)
    bloques: List[BloquePrueba] = Field(default_factory=list)


class DocumentoRubricaJSON(BaseModel):
    version: Literal[1] = 1
    tipo_plantilla: Literal["RUBRICA"] = "RUBRICA"
    titulo_documento: str
    configuracion_global: ConfiguracionGlobal = Field(default_factory=ConfiguracionGlobal)
    bloques: List[BloqueRubrica] = Field(default_factory=list)


class DocumentoPautaCotejoJSON(BaseModel):
    version: Literal[1] = 1
    tipo_plantilla: Literal["PAUTA_COTEJO"] = "PAUTA_COTEJO"
    titulo_documento: str
    configuracion_global: ConfiguracionGlobal = Field(default_factory=ConfiguracionGlobal)
    bloques: List[BloquePautaCotejo] = Field(default_factory=list)


# =========================================================================
# GENERADOR DINÁMICO DE ESQUEMAS JSON (EXTENSIBILIDAD TOTAL)
# =========================================================================
def get_dynamic_json_schema(tipo: TipoPlantilla = "PRUEBA") -> dict:
    """
    Genera dinámicamente el JSON Schema a partir del modelo Pydantic especializado.
    Si se modifica o añade cualquier bloque en template_schemas.py, el esquema enviado
    al LLM se actualiza de forma 100% automática sin necesidad de editar strings de prompts.
    """
    if tipo == "PRUEBA":
        return DocumentoPruebaJSON.model_json_schema()
    elif tipo == "RUBRICA":
        return DocumentoRubricaJSON.model_json_schema()
    elif tipo == "PAUTA_COTEJO":
        return DocumentoPautaCotejoJSON.model_json_schema()
    else:
        return DocumentoPlantillaJSON.model_json_schema()
