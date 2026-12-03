# Delta Specification: ai-material-generation

## MODIFIED Requirements

### Requirement: Parametrización y Validación en Modales de Generación Asistida
El sistema DEBE (SHALL) filtrar estrictamente archivos `APOYO` indexables mediante `isIndexableFileType`, usar instrucciones conceptuales en prompt libre y generar títulos automáticamente.

#### Scenario: Generación de Instrumento restringida a documentos oficiales y apoyo indexable
- **WHEN** el docente abre `GenerarInstrumentoModal`
- **THEN** el selector base filtra archivos `DOCUMENTO` y, solo para `'SOLUCIONARIO'`, habilita un selector de contexto `APOYO` (`supportFiles`) filtrado estrictamente con `isIndexableFileType(f)`, excluyendo audio, video local/web o binarios no indexables.

#### Scenario: Selector de contexto de apoyo en documentos de evaluación
- **WHEN** el docente abre `GenerarDocumentoModal`
- **THEN** `supportFiles` y `SelectorContextoApoyo` filtran estrictamente archivos `tipo_documento = 'APOYO'` validados con `isIndexableFileType(f)`, excluyendo audio, video local/web o binarios no indexables para evitar fallos en el paso 1/6 de pre-indexación.

#### Scenario: Prompt libre conceptual sin controles numéricos ni dificultad
- **WHEN** el docente interactúa con el modal de generación de evaluación
- **THEN** el sistema expone tipo de evaluación, selector de contexto y prompt libre conceptual, generando el título automáticamente con `templateNaming.ts` sin selectores de dificultad ni cantidad fija.

---

### Requirement: Generación de Rúbricas Analíticas con Dimensionalidad Adaptativa (3 a 7 Niveles)
El sistema DEBE (SHALL) adaptar prompt, auto-curación y validación para generar matrices de rúbrica de 3 a 7 columnas con claves dinámicas por nivel y suma de ponderaciones normalizada al 100%.

#### Scenario: Generación de rúbrica con N columnas y pesos normalizados
- **WHEN** se solicita una rúbrica con `cantidad_columnas = N` (`3 <= N <= 7`) o selección autónoma (5 por defecto)
- **THEN** la matriz contiene exactamente `N` niveles, cada criterio mapea `descriptores_por_nivel` únicamente a las claves reales de esos `N` niveles y los pesos (`peso_porcentaje`) suman exactamente 100%.

#### Scenario: Rechazo de estructuras con cardinalidad fuera de rango
- **WHEN** la salida del LLM produce menos de 3 o más de 7 niveles de desempeño
- **THEN** la validación Pydantic rechaza la estructura e instruye autocorrección o fallback a la escala estándar de 5 niveles.

---

### Requirement: Emisión Autónoma y Desacoplada de Notificaciones de Generación
El microservicio `ai-service` DEBE (SHALL) insertar notificaciones directamente en `tabla_notificacion` al persistir el documento o fallar, independientemente de la sesión activa del docente.

#### Scenario: Notificación de finalización exitosa emitida desde el microservicio
- **WHEN** `TemplatePersistenceService` inserta un archivo generado en `tabla_archivo`
- **THEN** resuelve `ref_curso` desde `tabla_evaluacion` y registra una fila en `tabla_notificacion` con `tipo_evento = 'IA_GENERACION_COMPLETA'`, `ref_usuario = ref_gestor`, `ref_evaluacion`, `ref_curso` y `url_destino` completa (`/docente/curso/{curso_id}/evaluacion/{evaluacion_id}/plantilla?tipo={tipo_plantilla}&archivoId={archivo_id}`), eliminando la ruta rota `/plantilla?archivoId=...`.

#### Scenario: Notificación de error emitida desde el microservicio
- **WHEN** ocurre una excepción irrecuperable durante un trabajo que cuenta con `ref_gestor`
- **THEN** `ai-service` registra una fila en `tabla_notificacion` con `tipo_evento = 'IA_GENERACION_ERROR'` detallando la causa del fallo.
