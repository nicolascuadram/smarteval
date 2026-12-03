# Diseño Técnico: `remediate-ai-and-design-system`

## 1. Arquitectura y Flujos Modificados

### 1.1 Persistencia de Plantillas IA y Construcción de `url_destino` (`BUG-01`)
`TemplatePersistenceService.save_generated_template` ya consulta `ref_gestor` y `ref_curso` desde `tabla_evaluacion`, pero ignora `ref_curso` al emitir la notificación en `tabla_notificacion`. Se actualiza la construcción de `url_destino` usando el `tipo_plantilla` del documento y el `ref_curso` resuelto.

```mermaid
sequenceDiagram
    autonumber
    participant Gen as generation_service
    participant Persist as template_persistence_service
    participant DB as Supabase DB (tabla_evaluacion / tabla_archivo / tabla_notificacion)

    Gen->>Persist: save_generated_template(eval_id, doc, tipo_documento, ref_gestor)
    Persist->>DB: SELECT ref_gestor, ref_curso FROM tabla_evaluacion WHERE id = eval_id
    DB-->>Persist: { ref_gestor, ref_curso }
    Persist->>DB: INSERT INTO tabla_archivo (...) RETURNING id
    DB-->>Persist: saved_record { id: archivo_id }
    Note over Persist: tipo_plantilla = getattr(doc, "tipo_plantilla", None) or tipo_documento
    alt ref_curso disponible
        Persist->>Persist: url_destino = "/docente/curso/{ref_curso}/evaluacion/{eval_id}/plantilla?tipo={tipo_plantilla}&archivoId={archivo_id}"
    else ref_curso ausente (fallback)
        Persist->>Persist: url_destino = "/docente/evaluacion/{eval_id}"
    end
    Persist->>DB: INSERT INTO tabla_notificacion (ref_usuario, ref_evaluacion, ref_curso, url_destino, ...)
```

### 1.2 Ensamblado Dinámico de Rúbricas 3–7 Columnas y Normalización al 100% (`BUG-03`)
En `ai-service/services/generation_service.py`, `_auto_fix_common_block_anomalies` debe respetar la dimensionalidad real de `contenido["niveles"]` (entre 3 y 7) en lugar de forzar las 5 claves de `utalca_niveles_canonicos`, y normalizar los pesos de los criterios al 100.0%.

```mermaid
flowchart TD
    Start["Bloque MATRIZ_RUBRICA en _auto_fix_common_block_anomalies"] --> CheckNiveles{"¿Existe contenido['niveles']\ncon 3..7 elementos?"}
    CheckNiveles -- "No" --> Fallback5["Asignar utalca_niveles_canonicos (5 niveles)"]
    CheckNiveles -- "Sí" --> KeepNiveles["Conservar niveles generados (N columnas, 3 <= N <= 7)"]
    Fallback5 --> ExtractIds["level_ids = [lvl['id'] for lvl in contenido['niveles']]"]
    KeepNiveles --> ExtractIds

    ExtractIds --> CleanCrit["Para cada criterio: filtrar/rellenar descriptores_por_nivel\nsolo para las claves en level_ids"]
    CleanCrit --> SumWeights["Calcular total_peso = sum(crit['peso_porcentaje'])"]
    SumWeights --> CheckSum{"¿total_peso > 0?"}
    CheckSum -- "No" --> EqualWeights["Asignar peso equitativo 100 / M\ny ajustar residuo en último criterio"]
    CheckSum -- "Sí" --> ScaleWeights["Escalar cada peso = round(peso * 100 / total_peso, 1)\ny ajustar residuo (100.0 - suma) en último criterio"]
    EqualWeights --> Scaffold["En _assemble_document_with_scaffold:\nadaptar instrucción según len(niveles) o cantidad_columnas"]
    ScaleWeights --> Scaffold
```

---

## 2. Contratos de Datos e Interfaces

### 2.1 Backend Python (`ai-service`, Pydantic v2)

#### `DatosEstudiantePayload` (`ai-service/schemas/template_schemas.py`) — `TECH-01`
Se elimina el campo muerto `mostrar_firma` del modelo y de su instanciación en `generation_service.py`. **Se preserva** `mostrar_firma_evaluador: bool = False` en `TablaListaCotejoPayload`.

```python
class DatosEstudiantePayload(BaseModel):
    mostrar_seccion: bool = True
    mostrar_nombre: bool = True
    mostrar_rut: bool = True
    mostrar_matricula: bool = False
    mostrar_numero_copia: bool = True
    texto_nombre_placeholder: str = "NOMBRE (NO LLENAR):"
    etiqueta_seccion: str = "SECCION:"
```

#### `MatrizRubricaPayload` (`ai-service/schemas/template_schemas.py` y `generation_service.py`) — `BUG-03`
- `niveles`: `list[NivelDesempeno]` con longitud `3 <= N <= 7`.
- `criterios`: cada `CriterioRubrica` posee `descriptores_por_nivel: dict[str, str]` cuyas claves coinciden exactamente con `[n.id for n in niveles]`, y `sum(c.peso_porcentaje for c in criterios) == 100.0` (con tolerancia de punto flotante corregida asignando el residuo de redondeo `round(100.0 - sum_prev, 1)` al último criterio).

#### Limpieza RAG y Configuración (`ai-service`) — `TECH-01`
- `ai-service/core/config.py`: Eliminar `CHUNK_SIZE: int = 1000` y `CHUNK_OVERLAP: int = 200` (el chunking real usa `parent_chunk_size=1500/150` y `child_chunk_size=350/50` en `chunking_service.py`).
- `ai-service/services/retrieval_service.py`: Eliminar `cosine_similarity()` y `apply_mmr()` (no se usan en el pipeline RRF `k=60`).
- `ai-service/services/query_transformer.py`: Eliminar `generate_hyde_expansion()` (sin invocaciones productivas).

### 2.2 Frontend TypeScript / React (`frontend`)

#### Filtro Estricto de Contexto Indexable (`BUG-04`)
En `GenerarDocumentoModal.tsx` y `GenerarInstrumentoModal.tsx`:
```typescript
import { isIndexableFileType } from '@core/utils/fileClassification';

const supportFiles = files.filter(
    (f) => f.tipo_documento === 'APOYO' && isIndexableFileType(f)
);
```

#### Diálogos Institucionales en Panel Admin IA (`UX-03`)
En `LlmCatalogSection.tsx` y `EmbeddingSection.tsx` se sustituyen `alert()` y `window.confirm()` por las utilidades de `@components/ui`:
```typescript
import { ConfirmDialog, feedback } from '@components/ui';
// Validaciones y resultados:
feedback.warning('Debe existir al menos un modelo habilitado para los docentes.');
feedback.success(`Éxito: ${res.message}`);
feedback.error(err.message || 'Error al adaptar la dimensión en la base de datos.');
// Confirmación destructiva en EmbeddingSection.tsx:
<ConfirmDialog
    isOpen={pendingMigrationDim !== null}
    title="Confirmar migración dimensional"
    message={confirmMsg}
    confirmText="Migrar dimensión"
    variant="danger"
    onConfirm={executeDimensionMigration}
    onCancel={() => setPendingMigrationDim(null)}
/>
```

---

## 3. Estrategia de Empaquetado Local de Tipografía y CSS (`UX-01`, `UX-02`)

1. **Descarga y almacenamiento de 10 archivos WOFF2 (`UX-01.1 Opción B`):**
   - Destino: `frontend/src/assets/fonts/`
   - Archivos: `public-sans-latin-{400,500,600,700,800}-normal.woff2` y `public-sans-latin-ext-{400,500,600,700,800}-normal.woff2` (obtenidos desde `@fontsource/public-sans` o Google Fonts WOFF2 oficial, sin instalar dependencias npm innecesarias si se copian los `.woff2` estáticos).
   - Se conservan los 10 archivos `inter-*.woff2` existentes como respaldo local.
2. **Declaración `@font-face` en `frontend/src/assets/styles/global.css`:**
   - Agregar las 10 reglas `@font-face { font-family: "Public Sans"; ... font-display: swap; }` con los mismos `unicode-range` de `latin` y `latin-ext` usados para `Inter`.
   - Mantener `--font-sans: "Public Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif;`.
3. **Tokens de interacción y accesibilidad (`UX-02`):**
   - Reemplazar en `.btn-primary:hover:not(:disabled)`:
     ```css
     .btn-primary:hover:not(:disabled) {
       background-color: var(--color-primary-hover);
       border-color: var(--color-primary-hover);
     }
     ```
   - Agregar regla global de foco accesible:
     ```css
     :focus-visible {
       outline: 2px solid var(--color-primary);
       outline-offset: 2px;
     }
     ```
4. **Limpieza documental KaTeX (`UX-01.2`):**
   - Verificar que `DESIGN.md`, `AGENTS.md`, `openspec/config.yaml` y `openspec/specs/design-system/spec.md` no contengan afirmaciones falsas de KaTeX activo en el frontend (manteniendo únicamente la prohibición de alterar sintaxis LaTeX en `ai-service` y la deuda `DEBT-TPL-01` en `template-builder/spec.md`).

---

## 4. Impacto en Esquema de Base de Datos y Políticas RLS

- **Sin impacto en DDL ni RLS:** Este cambio no agrega ni altera tablas, columnas, índices, funciones RPC ni políticas RLS en `backend/dev/schema.sql` o `backend/dev/rls_policies.sql`.
- `template_persistence_service.py` continúa operando mediante el cliente `service_role` leyendo `tabla_evaluacion.ref_curso` e insertando en `tabla_archivo` y `tabla_notificacion`.
