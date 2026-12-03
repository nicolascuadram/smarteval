---
name: fastapi-pydantic-v2
description: "Buenas prácticas, patrones arquitectónicos y testing para microservicios desarrollados con FastAPI y Pydantic v2. Cubre esquemas dinámicos, uniones discriminadas, validadores modernos, manejo asíncrono, background tasks, testing con mocks en Pytest y estructuración de salidas para LLMs."
---

# Guía de Desarrollo: FastAPI y Pydantic v2

Esta skill establece las directrices técnicas, patrones de diseño y normas de testing para el microservicio de Inteligencia Artificial (`ai-service`) y futuros servicios construidos con **FastAPI** y **Pydantic v2**.

---

## 1. Pydantic v2: Modelado Robusto y Salidas Estructuradas

### 1.1 Uniones Discriminadas Polimórficas (Bloques Dinámicos)
Para modelar colecciones heterogéneas de bloques (como los 11 bloques JSON de SmartEval):

```python
from typing import Annotated, Literal, Union, List
from pydantic import BaseModel, Field

class BloqueEncabezado(BaseModel):
    id: str
    tipo: Literal["ENCABEZADO_INSTITUCIONAL"]
    contenido: dict

class BloquePregunta(BaseModel):
    id: str
    tipo: Literal["ITEM_PREGUNTA"]
    contenido: dict

# Unión discriminada estricta por la clave 'tipo'
BloqueCualquiera = Annotated[
    Union[BloqueEncabezado, BloquePregunta],
    Field(discriminator="tipo")
]

class DocumentoPlantilla(BaseModel):
    version: int = 1
    bloques: List[BloqueCualquiera]
```

### 1.2 Validadores Modernos (`field_validator` y `model_validator`)
En Pydantic v2, `@validator` y `@root_validator` están obsoletos:

```python
from pydantic import BaseModel, field_validator, model_validator

class ItemEvaluacion(BaseModel):
    numero: str
    puntaje: float

    # Validador de campo individual
    @field_validator("puntaje")
    @classmethod
    def validar_puntaje_positivo(cls, v: float) -> float:
        if v < 0:
            raise ValueError("El puntaje no puede ser negativo")
        return round(v, 2)

    # Validador de modelo completo (modo 'after' recibe 'self')
    @model_validator(mode="after")
    def verificar_consistencia(self) -> "ItemEvaluacion":
        if not self.numero.strip():
            self.numero = "1"
        return self

    # Validador previo a la conversión (modo 'before' recibe 'data: dict')
    @model_validator(mode="before")
    @classmethod
    def normalizar_datos_crudos(cls, data: dict) -> dict:
        if isinstance(data, dict) and "score" in data:
            data["puntaje"] = data.pop("score")
        return data
```

### 1.3 Generación Dinámica de JSON Schema para LLMs
Al solicitar *Structured Outputs* a modelos en OpenRouter o OpenAI:

```python
def get_schema_for_llm(model_cls: type[BaseModel]) -> dict:
    """Genera JSON Schema limpio sin referencias circulares complejas."""
    schema = model_cls.model_json_schema()
    return schema
```

---

## 2. FastAPI: Diseño Asíncrono y Desacoplamiento

### 2.1 `async def` vs `def` en Endpoints
* **Usa `async def`** cuando el endpoint realice operaciones de I/O puramente asíncronas con `await` (llamadas HTTP con `httpx.AsyncClient`, clientes asíncronos de OpenAI o consultas a base de datos asíncronas).
* **Usa `def` tradicional** si el endpoint ejecuta librerías de Python síncronas bloqueantes (como parsing de PDF con `pypdf`, `python-docx` o transformaciones pesadas de CPU). FastAPI ejecutará automáticamente las funciones `def` en un threadpool separado, evitando congelar el Event Loop.

### 2.2 Tareas Asíncronas en Segundo Plano (`BackgroundTasks`)
Para procesos como la indexación y vectorización de documentos sin demorar la respuesta HTTP:

```python
from fastapi import APIRouter, BackgroundTasks, status

router = APIRouter()

async def pipeline_indexacion(archivo_id: str):
    # Proceso pesado: descarga binario, chunking, embeddings en OpenRouter y pgvector
    ...

@router.post("/index", status_code=status.HTTP_202_ACCEPTED)
async def solicitar_indexacion(
    payload: IndexRequest,
    background_tasks: BackgroundTasks
):
    background_tasks.add_task(pipeline_indexacion, payload.archivo_id)
    return {"message": "Indexación iniciada en segundo plano", "archivo_id": payload.archivo_id}
```

### 2.3 Separación de DTOs (Request / Response)
Nunca exponer los modelos internos de persistencia directamente en la API:
* `GenerateEvaluationRequest`: Entrada validada con valores por defecto amigables.
* `GenerateResponse`: Salida enriquecida con metadatos de trazabilidad, tokens consumidos y latencia.

---

## 3. Estrategia de Testing y Mocks Aislados (Pytest)

### 3.1 Regla de Oro: Pruebas Herméticas y Fuera de Red
Las pruebas unitarias y de integración de endpoints deben ser **100% independientes de la red externa y de contenedores Docker**:
* Nunca permitir que una prueba intente conectarse a `http://kong:8000` o a OpenRouter en vivo a menos que sea un test marcado explícitamente como `@pytest.mark.live`.
* Siempre mockear la capa de persistencia y de LLM.

### 3.2 Mocking de Supabase y Persistencia
Al probar endpoints que guardan en base de datos (`template_persistence_service`):

```python
from unittest.mock import MagicMock, patch

def test_endpoint_con_persistencia_mockeada(client):
    mock_persisted = {
        "id": "mock-uuid-1234",
        "nombre": "Prueba de Algoritmos.pdf",
        "storage_path": "evaluaciones/eval-1/doc.pdf"
    }

    with patch("services.template_persistence_service.template_persistence_service.persist_generated_template") as mock_persist:
        mock_persist.return_value = mock_persisted
        
        response = client.post("/api/v1/generate/evaluation", json={...})
        
        assert response.status_code == 200
        assert response.json()["archivo_id"] == "mock-uuid-1234"
        mock_persist.assert_called_once()
```

### 3.3 Fixtures Reutilizables en `conftest.py`
Definir mocks estándar para el cliente de OpenRouter y Supabase a nivel de fixtures para evitar duplicación entre suites.
