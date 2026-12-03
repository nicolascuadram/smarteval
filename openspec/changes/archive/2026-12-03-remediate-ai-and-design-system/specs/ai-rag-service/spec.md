# Delta Specification: ai-rag-service

## MODIFIED Requirements

### Requirement: Generación Estructurada, Auto-Curación y Rúbricas Dinámicas
El sistema DEBE (SHALL) invocar al LLM con `json_object`, ejecutar hasta 1 reintento de autocorrección, ensamblar el scaffold institucional y adaptar rúbricas de 3 a 7 columnas con pesos normalizados al 100%.

#### Scenario: Reparación de JSON y rúbricas de N columnas
- **WHEN** el LLM responde con delimitadores markdown, nombres coloquiales o rúbricas de `N` columnas (`3 <= N <= 7`)
- **THEN** `_auto_fix_common_block_anomalies` conserva los `N` niveles generados, completa o poda `descriptores_por_nivel` iterando dinámicamente sobre `[lvl["id"] for lvl in contenido["niveles"]]` (sin forzar las 5 claves de `utalca_niveles_canonicos`) y normaliza `peso_porcentaje` a 100.0% ajustando el residuo de redondeo en el último criterio.

#### Scenario: Instrucciones del scaffold adaptadas a N columnas
- **WHEN** `_assemble_document_with_scaffold` genera las instrucciones para una `RUBRICA`
- **THEN** adapta el texto de cantidad de niveles a la dimensionalidad real de la matriz cuando `cantidad_columnas != 5`, evitando afirmar `"5 niveles canónicos"` en rúbricas de 3, 4, 6 o 7 columnas.

---

### Requirement: Persistencia del Artefacto, PDF Placeholder y Notificación
El sistema DEBE (SHALL) guardar el documento generado en `tabla_archivo` (`origen='IA'`), subir un PDF placeholder en blanco de 1 página y registrar la alerta en `tabla_notificacion` con `url_destino` válida.

#### Scenario: Finalización exitosa del pipeline de generación
- **WHEN** la validación del documento concluye satisfactoriamente
- **THEN** `template_persistence_service` inserta en `tabla_archivo`, sube el PDF placeholder vía `pypdf` y crea una notificación con `url_destino = "/docente/curso/{ref_curso}/evaluacion/{eval_id}/plantilla?tipo={tipo_plantilla}&archivoId={archivo_id}"` (o `/docente/evaluacion/{eval_id}` como fallback si `ref_curso` es nulo).

---

## ADDED Requirements

### Requirement: Higiene de Código Productivo y Esquemas en ai-service
El microservicio `ai-service` DEBE (SHALL) mantener su base de código libre de funciones y configuraciones muertas (`apply_mmr`, `cosine_similarity`, `generate_hyde_expansion`, `CHUNK_SIZE`, `CHUNK_OVERLAP`, `mostrar_firma` en `DatosEstudiantePayload`), preservando `mostrar_firma_evaluador` en `TablaListaCotejoPayload`.

#### Scenario: Eliminación de código muerto sin afectar capacidades activas
- **WHEN** se ejecuta la suite de pruebas `pytest` tras remover los símbolos muertos en `retrieval_service.py`, `query_transformer.py`, `core/config.py`, `template_schemas.py` y `generation_service.py`
- **THEN** el servicio arranca e indexa/genera con la arquitectura Small-to-Big + RRF `k=60` vigente, `TablaListaCotejoPayload` conserva `mostrar_firma_evaluador`, y toda la suite de pruebas pasa sin errores de importación.
