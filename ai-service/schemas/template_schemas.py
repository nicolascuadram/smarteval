import uuid
from typing import Annotated, Any, Literal, Union

from pydantic import BaseModel, Field, model_validator


def generate_block_id() -> str:
    return f"b_{uuid.uuid4().hex[:8]}"


# =========================================================================
# TIPOS BÁSICOS Y ENUMS
# =========================================================================
TipoPlantilla = Literal["PRUEBA", "RUBRICA", "PAUTA_COTEJO", "SOLUCIONARIO", "PERSONALIZADA"]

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
    puntaje_total: str | float | int = "6.0 puntos"
    exigencia: str = "60% para Nota 4.0"
    tiempo_estimado: str = "90 minutos"
    mostrar_logo: bool = True
    logo_url: str | None = "/img/logos/utalca-logo.png"
    alineacion_logo: Literal["izquierda", "centro"] = "centro"


class DatosEstudiantePayload(BaseModel):
    mostrar_seccion: bool = True
    mostrar_nombre: bool = True
    mostrar_rut: bool = True
    mostrar_matricula: bool = False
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
    items: list[str] = Field(default_factory=list)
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
    enunciado: str = ""
    puntaje: str | float | int = "1.0"
    tipo_respuesta: TipoRespuesta = "LINEAS_PUNTEADAS"
    cantidad_lineas: int = 3

    @model_validator(mode="before")
    @classmethod
    def normalize_sub_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if not data.get("enunciado"):
                data["enunciado"] = str(data.get("texto") or data.get("pregunta") or data.get("descripcion") or "")
            if "tipo_respuesta" in data:
                resp = str(data["tipo_respuesta"]).upper().strip()
                if "CUADRO" in resp or "BOX" in resp or "TEXTO" in resp:
                    data["tipo_respuesta"] = "CUADRO_TEXTO"
                elif "LIBRE" in resp or "ESPACIO" in resp:
                    data["tipo_respuesta"] = "ESPACIO_LIBRE"
                else:
                    data["tipo_respuesta"] = "LINEAS_PUNTEADAS"
        return data


class AlternativaPregunta(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    letra: str = "A"
    texto: str = ""
    es_correcta: bool | None = None

    @model_validator(mode="before")
    @classmethod
    def normalize_alt_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if not data.get("texto"):
                data["texto"] = str(data.get("enunciado") or data.get("opcion") or data.get("descripcion") or "")
        return data


class ItemPreguntaPayload(BaseModel):
    numero: str = "1"
    enunciado: str = ""
    puntaje: str | float | int = "1.0"
    modalidad: ModalidadPregunta = "DESARROLLO"
    tipo_respuesta: TipoRespuesta = "LINEAS_PUNTEADAS"
    cantidad_lineas: int = 4
    opciones_alternativas: list[AlternativaPregunta] = Field(default_factory=list)
    sub_incisos: list[SubIncisoPregunta] = Field(default_factory=list)

    @model_validator(mode="before")
    @classmethod
    def normalize_item_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if not data.get("enunciado"):
                data["enunciado"] = str(data.get("pregunta") or data.get("texto") or data.get("titulo") or "")
            if "numero" in data and not isinstance(data["numero"], str):
                data["numero"] = str(data["numero"])
            if "modalidad" in data:
                mod = str(data["modalidad"]).upper().strip()
                if "MULTIPL" in mod or "OPCION" in mod or "ALTERNATIVA" in mod:
                    data["modalidad"] = "SELECCION_MULTIPLE"
                elif "INCISO" in mod or "SUB" in mod:
                    data["modalidad"] = "SUB_INCISOS"
                else:
                    data["modalidad"] = "DESARROLLO"
            if "tipo_respuesta" in data:
                resp = str(data["tipo_respuesta"]).upper().strip()
                if "CUADRO" in resp or "BOX" in resp or "TEXTO" in resp:
                    data["tipo_respuesta"] = "CUADRO_TEXTO"
                elif "LIBRE" in resp or "ESPACIO" in resp:
                    data["tipo_respuesta"] = "ESPACIO_LIBRE"
                else:
                    data["tipo_respuesta"] = "LINEAS_PUNTEADAS"
        return data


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
    puntos: float | None = None


class CriterioRubrica(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    nombre: str
    peso_porcentaje: float = 20.0  # Suma total de criterios debe ser 100%
    descriptores_por_nivel: dict[str, str] = Field(
        default_factory=dict, description="Diccionario clave nivel_id -> descriptor cualitativo"
    )


class MatrizRubricaPayload(BaseModel):
    cantidad_columnas: int | None = Field(
        default=None, ge=3, le=7, description="Cantidad de columnas/niveles configurados (entre 3 y 7)"
    )
    niveles: list[NivelDesempeno] = Field(
        default_factory=list,
        description="Lista graduada de niveles de desempeño (entre 3 y 7 niveles)"
    )
    criterios: list[CriterioRubrica] = Field(default_factory=list)
    mostrar_peso: bool = True
    mostrar_resumen_calificacion: bool = True
    espacio_retroalimentacion: bool = True

    @model_validator(mode="after")
    def validate_and_sync_columnas(self) -> "MatrizRubricaPayload":
        if self.niveles:
            if len(self.niveles) < 3 or len(self.niveles) > 7:
                raise ValueError(
                    f"La matriz de rúbrica debe contener entre 3 y 7 niveles de desempeño (recibidos {len(self.niveles)})."
                )
            if self.cantidad_columnas is None:
                self.cantidad_columnas = len(self.niveles)
        return self


class ItemCotejo(BaseModel):
    id: str = Field(default_factory=generate_block_id)
    numero: int = 1
    indicador: str
    puntaje_maximo: float = 1.0
    observaciones_default: str = ""


class TablaListaCotejoPayload(BaseModel):
    items: list[ItemCotejo] = Field(default_factory=list)
    mostrar_puntajes: bool = True
    mostrar_observaciones: bool = True
    mostrar_firma_evaluador: bool = False


class TextoLibrePayload(BaseModel):
    contenido: str = ""
    estilo: EstiloTextoLibre = "NORMAL"

    @model_validator(mode="before")
    @classmethod
    def normalize_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if not data.get("contenido") and data.get("texto"):
                data["contenido"] = str(data["texto"])
        return data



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


BloqueInstruccionesGenerales = BloqueInstrucciones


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
    BloqueEncabezado | BloqueDatosEstudiante | BloqueMetadatosActividad | BloqueInstrucciones | BloqueSeccionTitulo | BloqueItemPregunta | BloqueCodigoFuente | BloqueImagenFigura | BloqueMatrizRubrica | BloqueTablaListaCotejo | BloqueTextoLibre,
    Field(discriminator="tipo"),
]


# =========================================================================
# SUB-UNIONES ESPECIALIZADAS PARA GENERACIÓN (EVITAN ALUCINACIONES)
# =========================================================================
BloquePrueba = Annotated[
    BloqueEncabezado | BloqueDatosEstudiante | BloqueMetadatosActividad | BloqueInstrucciones | BloqueSeccionTitulo | BloqueItemPregunta | BloqueCodigoFuente | BloqueImagenFigura | BloqueTextoLibre,
    Field(discriminator="tipo"),
]

BloqueRubrica = Annotated[
    BloqueEncabezado | BloqueMetadatosActividad | BloqueInstrucciones | BloqueMatrizRubrica | BloqueTextoLibre,
    Field(discriminator="tipo"),
]

BloquePautaCotejo = Annotated[
    BloqueEncabezado | BloqueMetadatosActividad | BloqueInstrucciones | BloqueTablaListaCotejo | BloqueTextoLibre,
    Field(discriminator="tipo"),
]


# =========================================================================
# CONFIGURACIÓN GLOBAL Y ESTRUCTURA RAÍZ
# =========================================================================
BloqueSolucionario = Annotated[
    Union[
        BloqueSeccionTitulo,
        BloqueItemPregunta,
        BloqueCodigoFuente,
        BloqueTextoLibre,
        BloqueInstruccionesGenerales,
    ],
    Field(discriminator="tipo"),
]


class ConfiguracionGlobal(BaseModel):
    tamano_hoja: TamanoHoja = "LETTER"
    margenes: Margenes = "NORMAL"
    tamano_fuente_base: TamanoFuenteBase = 11
    mostrar_numeracion_pagina: bool = True
    incluir_qr_evaluacion: bool = False
    posicion_qr: QrCornerPosition = "TOP_RIGHT"

    @model_validator(mode="before")
    @classmethod
    def normalize_config(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return {
                "tamano_hoja": "LETTER",
                "margenes": "NORMAL",
                "tamano_fuente_base": 11,
                "mostrar_numeracion_pagina": True,
                "incluir_qr_evaluacion": False,
                "posicion_qr": "TOP_RIGHT",
            }

        # 1. Margenes (acepta 'normal', 'compacto', 'NORMAL', 'COMPACTO', etc.)
        m = str(data.get("margenes", "NORMAL")).upper().strip()
        data["margenes"] = "COMPACTO" if "COMPACT" in m else "NORMAL"

        # 2. Tamaño de hoja (acepta 'letter', 'a4', 'LETTER', 'A4', etc.)
        h = str(data.get("tamano_hoja", "LETTER")).upper().strip()
        data["tamano_hoja"] = "A4" if "A4" in h else "LETTER"

        # 3. Tamaño de fuente (10, 11 o 12, incluso si viene como string)
        try:
            f = int(data.get("tamano_fuente_base", 11))
            data["tamano_fuente_base"] = f if f in (10, 11, 12) else 11
        except Exception:
            data["tamano_fuente_base"] = 11

        # 4. Posición QR (soporta inglés y español)
        qr = str(data.get("posicion_qr", "TOP_RIGHT")).upper().replace("-", "_").strip()
        qr_map = {
            "TOP_RIGHT": "TOP_RIGHT",
            "TOP_LEFT": "TOP_LEFT",
            "BOTTOM_RIGHT": "BOTTOM_RIGHT",
            "BOTTOM_LEFT": "BOTTOM_LEFT",
            "SUPERIOR_DERECHA": "TOP_RIGHT",
            "SUPERIOR_IZQUIERDA": "TOP_LEFT",
            "INFERIOR_DERECHA": "BOTTOM_RIGHT",
            "INFERIOR_IZQUIERDA": "BOTTOM_LEFT",
        }
        data["posicion_qr"] = qr_map.get(qr, "TOP_RIGHT")

        data.setdefault("mostrar_numeracion_pagina", True)
        data.setdefault("incluir_qr_evaluacion", False)
        return data


class DocumentoPlantillaJSON(BaseModel):
    """
    Estructura raíz canónica de un documento de evaluación o instrumento.
    Espejo 100% fiel de DocumentoPlantillaJSON en frontend/src/types/template.types.ts
    """
    version: Literal[1] = 1
    tipo_plantilla: TipoPlantilla
    titulo_documento: str
    configuracion_global: ConfiguracionGlobal = Field(default_factory=ConfiguracionGlobal)
    bloques: list[BloqueDocumento] = Field(default_factory=list)


# Modelos especializados para forzar Structured Outputs estrictos por tipo de documento
class DocumentoPruebaJSON(BaseModel):
    version: Literal[1] = 1
    tipo_plantilla: Literal["PRUEBA"] = "PRUEBA"
    titulo_documento: str
    configuracion_global: ConfiguracionGlobal = Field(default_factory=ConfiguracionGlobal)
    bloques: list[BloquePrueba] = Field(default_factory=list)


class DocumentoRubricaJSON(BaseModel):
    version: Literal[1] = 1
    tipo_plantilla: Literal["RUBRICA"] = "RUBRICA"
    titulo_documento: str
    configuracion_global: ConfiguracionGlobal = Field(default_factory=ConfiguracionGlobal)
    bloques: list[BloqueRubrica] = Field(default_factory=list)


class DocumentoPautaCotejoJSON(BaseModel):
    version: Literal[1] = 1
    tipo_plantilla: Literal["PAUTA_COTEJO"] = "PAUTA_COTEJO"
    titulo_documento: str
    configuracion_global: ConfiguracionGlobal = Field(default_factory=ConfiguracionGlobal)
    bloques: list[BloquePautaCotejo] = Field(default_factory=list)


# =========================================================================
# MODELOS DE RESPUESTA ACOTADOS PARA GENERACIÓN LLM (SOLO BLOQUES PEDAGÓGICOS)
# =========================================================================
class DocumentoSolucionarioJSON(BaseModel):
    version: Literal[1] = 1
    tipo_plantilla: Literal["SOLUCIONARIO"] = "SOLUCIONARIO"
    titulo_documento: str
    configuracion_global: ConfiguracionGlobal = Field(default_factory=ConfiguracionGlobal)
    bloques: list[BloqueSolucionario] = Field(default_factory=list)


class RespuestaBloquesPruebaJSON(BaseModel):
    """
    Estructura simplificada requerida al LLM para evaluaciones (Prueba, Laboratorio, Tarea, Proyecto).
    Exige exclusivamente los bloques pedagógicos de contenido.
    """
    bloques: list[BloquePrueba] = Field(
        default_factory=list,
        description="Lista de bloques pedagógicos generados para la evaluación",
    )


class RespuestaBloquesRubricaJSON(BaseModel):
    """
    Estructura simplificada requerida al LLM para Rúbricas Analíticas.
    """
    bloques: list[BloqueRubrica] = Field(
        default_factory=list,
        description="Lista de bloques que conforman la rúbrica (incluyendo MATRIZ_RUBRICA)",
    )


class RespuestaBloquesPautaCotejoJSON(BaseModel):
    """
    Estructura simplificada requerida al LLM para Listas o Pautas de Cotejo.
    """
    bloques: list[BloquePautaCotejo] = Field(
        default_factory=list,
        description="Lista de bloques que conforman la pauta de cotejo (incluyendo TABLA_LISTA_COTEJO)",
    )


class RespuestaBloquesSolucionarioJSON(BaseModel):
    """
    Estructura simplificada requerida al LLM para Solucionarios y Pautas de Corrección.
    """
    bloques: list[BloqueSolucionario] = Field(
        default_factory=list,
        description="Lista de bloques con preguntas, respuestas modelo y criterios de corrección",
    )


class RespuestaBloquesGenericaJSON(BaseModel):
    """
    Contenedor genérico y flexible de bloques devueltos por el LLM.
    """
    bloques: list[BloqueDocumento] = Field(
        default_factory=list,
        description="Lista de bloques de contenido pedagógico",
    )


# =========================================================================
# GENERADOR DINÁMICO DE ESQUEMAS JSON (EXTENSIBILIDAD TOTAL)
# =========================================================================
def get_dynamic_json_schema(tipo: TipoPlantilla = "PRUEBA") -> dict:
    """
    Genera dinámicamente el JSON Schema a partir del modelo Pydantic de respuesta simplificado.
    El LLM únicamente recibe la especificación del contenedor {"bloques": [...]}, reduciendo
    el consumo innecesario de tokens y previniendo fallos de validación en configuraciones globales.
    """
    if tipo == "PRUEBA":
        return RespuestaBloquesPruebaJSON.model_json_schema()
    elif tipo == "RUBRICA":
        return RespuestaBloquesRubricaJSON.model_json_schema()
    elif tipo == "PAUTA_COTEJO":
        return RespuestaBloquesPautaCotejoJSON.model_json_schema()
    elif tipo == "SOLUCIONARIO":
        return RespuestaBloquesSolucionarioJSON.model_json_schema()
    else:
        return RespuestaBloquesGenericaJSON.model_json_schema()

