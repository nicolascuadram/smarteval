---
module: template-builder
subsystem: document-management
version: 1.0.0
status: stable
owner_agent_role: feature-developer
criticality: high
dependencies:
  - backend/dev/schema.sql#tabla_archivo
  - backend/dev/storage-bucket.sql#material-evaluaciones
  - openspec/specs/file-management/spec.md
  - openspec/specs/evaluation-lifecycle/spec.md
---

# Capacidad: Constructor de Instrumentos y Compilador PDF (template-builder)

## Purpose
Proveer un entorno visual interactivo y declarativo para diseñar, editar y previsualizar instrumentos de evaluación académica (pruebas, certámenes, rúbricas analíticas, pautas de cotejo y guías) mediante un sistema de bloques heterogéneos fuertemente tipados, gestionando borradores locales resilientes y compilando el documento final a PDF vectorial de calidad de imprenta.

---

## 1. Bounded Context y Límites de Responsabilidad

### Responsabilidades Primarias
- Modelar y validar el esquema JSON del documento de evaluación (`DocumentoPlantillaJSON`), estructurado en una jerarquía de configuración global y bloques polimórficos (`BloqueDocumento`).
- Proveer el catálogo de 4 plantillas predefinidas (*Presets*) adaptadas a los estándares de la Universidad de Talca: `crearPresetPrueba`, `crearPresetRubrica`, `crearPresetPautaCotejo` y `crearPresetSolucionario`.
- Gestionar las mutaciones del lienzo de bloques de forma inmutable mediante el hook [`useTemplateDocument`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/hooks/useTemplateDocument.ts) (basado en `useState`): adición, actualización de payload, reordenamiento vertical, duplicación (`dup_...`), salto de página (`salto_pagina_antes`) y eliminación.
- Mantener un mecanismo de autoguardado y persistencia en cliente (*Local Draft Storage*) con debounce de `600ms` y TTL de 7 días en `localStorage` a través de [`useTemplateAutoSave`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/hooks/useTemplateAutoSave.ts), permitiendo la recuperación mediante [`DraftRecoveryBanner`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/DraftRecoveryBanner.tsx).
- Compilar en tiempo real el árbol de bloques a un documento PDF vectorial en memoria utilizando `@react-pdf/renderer` cargado de forma diferida (*dynamic import*).
- Renderizar la vista previa del PDF generado en un lienzo Canvas de alta fidelidad mediante `pdfjs-dist` en [`PdfCanvasViewer`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/pdf/PdfCanvasViewer.tsx) (aislado con `client:only="react"`).
- Persistir la versión definitiva en base de datos (`tabla_archivo.datos_plantilla`), ejecutar autoguardado inicial automático (`isInitialSaving`) y almacenar el binario PDF en `material-evaluaciones` con su copia limpia `_raw.pdf`; el estampado posterior del código QR se gestiona desde `FileSettingsModal.tsx`.
- Interceptar intentos de navegación cuando existan modificaciones sin guardar mediante [`UnsavedChangesModal`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/modals/UnsavedChangesModal.tsx).

### Fuera de Alcance (Non-Goals)
- No genera los contenidos ni ítems mediante prompts a modelos de inteligencia artificial (responsabilidad de `ai-material-generation`).
- No administra los permisos de visibilidad ni la entrega de archivos a estudiantes (responsabilidad de `file-management`).
- No gestiona fechas límite ni ponderación global de la asignatura (responsabilidad de `evaluation-lifecycle`).

---

## 2. Contratos de Datos e Interfaces

### Esquema del Documento (`DocumentoPlantillaJSON`)
```typescript
export interface DocumentoPlantillaJSON {
    version: 1;
    tipo_plantilla: 'PRUEBA' | 'RUBRICA' | 'PAUTA_COTEJO' | 'SOLUCIONARIO' | 'PERSONALIZADA';
    titulo_documento: string;
    configuracion_global: {
        tamano_hoja: 'A4' | 'LETTER';
        margenes: 'NORMAL' | 'COMPACTO';
        tamano_fuente_base: 10 | 11 | 12;
        mostrar_numeracion_pagina: boolean;
        incluir_qr_evaluacion: boolean;
        posicion_qr: 'TOP_LEFT' | 'TOP_RIGHT' | 'BOTTOM_LEFT' | 'BOTTOM_RIGHT';
    };
    bloques: BloqueDocumento[];
}
```

### Catálogo de Bloques Polimórficos (`TipoBloque`)
1. **`ENCABEZADO_INSTITUCIONAL`:** Datos de la Universidad de Talca, facultad, carrera, asignatura, código, docente, período, puntaje total, escala de exigencia, tiempo estimado y logotipo institucional.
2. **`DATOS_ESTUDIANTE`:** Campos formales para nombre, RUT, sección, número de copia asignada y matrícula (`mostrar_matricula`).
3. **`METADATOS_ACTIVIDAD`:** Objetivos de aprendizaje, metodología, herramientas requeridas, escala de evaluación y canal de entrega.
4. **`INSTRUCCIONES_GENERALES`:** Reglas obligatorias de la evaluación y alerta formal de probidad académica.
5. **`SECCION_TITULO`:** Separador modular con número de sección, título, descripción y ponderación parcial.
6. **`ITEM_PREGUNTA`:** Pregunta evaluativa con soporte para 3 modalidades:
   - `DESARROLLO`: Con líneas punteadas, cuadro de texto delimitado o espacio libre.
   - `SELECCION_MULTIPLE`: Alternativas tipificadas con opción de indicar respuesta correcta.
   - `SUB_INCISOS`: Pregunta matriz con sub-preguntas desglosadas (a, b, c) y puntajes individuales.
7. **`CODIGO_FUENTE`:** Fragmento de código con tipografía monospace y nombre del archivo fuente (sin numeración automática de líneas).
8. **`IMAGEN_FIGURA`:** Imagen ilustrativa (diagramas, esquemas) con epígrafe formal, ancho porcentual y alineación.
9. **`MATRIZ_RUBRICA`:** Tabla analítica de evaluación con 5 niveles canónicos predeterminados (Pésimo, Deficiente, Regular, Bueno, Excelente; ajustable de 3 a 7 columnas), criterios ponderados en porcentaje y descriptores por celda.
10. **`TABLA_LISTA_COTEJO`:** Pauta binaria de indicadores observables, puntaje máximo, observaciones y casillero de firma del evaluador (`mostrar_firma_evaluador`).
11. **`TEXTO_LIBRE`:** Bloque editorial con estilos semánticos (`NORMAL`, `DESTACADO`, `CONSIDERACIONES`, `ANEXO`).

---

## 3. Invariantes Críticas del Sistema

> [!IMPORTANT]
> Reglas técnicas de integridad que garantizan la fidelidad visual y persistencia del editor:

- **INV-TPL-01 (Restricción de Origen en Persistencia):** La columna `datos_plantilla` en PostgreSQL solo puede contener datos JSON válidos cuando el origen del registro sea `'PLANTILLA'` o `'IA'` (`CONSTRAINT chk_archivo_datos_plantilla CHECK (datos_plantilla IS NULL OR origen IN ('PLANTILLA', 'IA'))`).
- **INV-TPL-02 (Inmutabilidad del Árbol de Estado):** Todo cambio en el editor debe retornar una copia profunda inmutable del documento. Cada bloque conserva su identificador único durante su ciclo de vida (`crypto.randomUUID()` en creación y prefijo `dup_` en duplicación) para evitar anomalías de foco y reordenamiento en el DOM.
- **INV-TPL-03 (Compilación Dual Atómica y Rollback Completo):** Al invocar `TemplateService.saveTemplateDocument`, el sistema compila el JSON a Blob PDF, almacena tanto la versión activa como la copia `_raw.pdf` en Supabase Storage, y registra o actualiza `tabla_archivo` con `datos_plantilla`. Si falla la inserción o actualización (`INSERT` o `UPDATE`) en base de datos, debe ejecutarse rollback eliminando `[storagePath, rawStoragePath]` en Storage para no dejar binarios huérfanos (`BUG-05`).
- **INV-TPL-04 (Consistencia de Borrador Local y Detección de Conflicto):** Los borradores en `localStorage` tienen vigencia de 7 días (debounce `600ms`). Si al abrir una plantilla existente se detecta un borrador local cuyo snapshot JSON difiere del `datos_plantilla` del servidor, el sistema despliega `DraftRecoveryBanner`, permitiendo al usuario restaurar o descartar los cambios locales.
- **INV-TPL-05 (Aislamiento SSR de Motores PDF):** `@react-pdf/renderer` debe cargarse mediante `import()` dinámico en cliente; `pdfjs-dist` se importa de forma estática top-level en `PdfCanvasViewer.tsx` pero queda aislado del servidor (SSR) mediante `client:only="react"` y empaquetado en el chunk `vendor-pdf` ([`frontend/astro.config.mjs`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/astro.config.mjs) L27-30).
- **INV-TPL-06 (Validación de Ponderación en Rúbricas):** En el bloque `MATRIZ_RUBRICA`, la suma de los pesos porcentuales (`peso_porcentaje`) de todos los criterios debe evaluarse visualmente, mostrando una advertencia destacada en la interfaz si el total difiere del 100%.

---

## 4. Diagramas de Flujo y Estados

### Jerarquía del Documento y Bloques Tipados
```mermaid
classDiagram
    class DocumentoPlantillaJSON {
        +Int version
        +TipoPlantilla tipo_plantilla
        +String titulo_documento
        +ConfiguracionGlobal configuracion_global
        +BloqueDocumento[] bloques
    }
    class ConfiguracionGlobal {
        +TamanoHoja tamano_hoja
        +Margen margenes
        +Int tamano_fuente_base
        +Boolean mostrar_numeracion_pagina
        +Boolean incluir_qr_evaluacion
        +QrCornerPosition posicion_qr
    }
    class BloqueDocumento {
        +String id
        +TipoBloque tipo
        +Boolean salto_pagina_antes
        +Object contenido
    }

    DocumentoPlantillaJSON *-- ConfiguracionGlobal
    DocumentoPlantillaJSON *-- "1..*" BloqueDocumento
```

### Ciclo de Edición, Autoguardado y Publicación
```mermaid
flowchart TD
    Start["Docente ingresa a TemplateEditor"] --> CheckLocal{"¿Existe borrador local que difiere del snapshot JSON del servidor?"}
    CheckLocal -- "Sí (snapshot distinto)" --> ShowBanner["Mostrar DraftRecoveryBanner\n(Restaurar o Descartar)"]
    CheckLocal -- "No / Descartado" --> LoadServer["Cargar datos_plantilla desde tabla_archivo o Preset\n(Si es nuevo: autoguardado inicial isInitialSaving)"]
    
    ShowBanner --> EditLoop["Docente modifica bloques / configuración"]
    LoadServer --> EditLoop

    EditLoop --> AutoSave["Debounce 600ms: saveLocalDraft en localStorage"]
    EditLoop --> DebouncePreview["Debounce 600ms: useTemplatePdfPreview\nCompilación en memoria -> Blob -> Canvas"]
    
    EditLoop --> UserSave["Docente presiona Guardar"]
    UserSave --> Compile["TemplateService.compileToBlob(documentoJson)"]
    Compile --> Upload["Subir active PDF y _raw.pdf a Supabase Storage"]
    Upload --> SaveDB["UPDATE/INSERT tabla_archivo con datos_plantilla JSON"]
    SaveDB --> ClearDraft["Limpiar borrador en localStorage"]
    ClearDraft --> Success["Documento actualizado y disponible"]
```

---

## Requirements

### Requirement: Inicialización y Aplicación de Presets Pedagógicos
El sistema DEBE (SHALL) permitir inicializar un nuevo instrumento evaluativo seleccionando presets prediseñados acordes a la normativa académica institucional.

#### Scenario: Creación desde Preset de Certamen/Control
- **WHEN** un docente selecciona el preset de prueba estándar para una evaluación existente
- **THEN** el sistema inicializa un `DocumentoPlantillaJSON` con encabezado institucional precargado con los datos del curso, sección de datos del estudiante, instrucciones generales y preguntas modelo.

#### Scenario: Creación desde Preset de Rúbrica Analítica
- **WHEN** el docente selecciona el preset de rúbrica
- **THEN** el lienzo se inicializa con una matriz estructurada con la escala predeterminada (por defecto 5 niveles canónicos de la Universidad de Talca: Pésimo a Excelente) y criterios base que totalizan el 100% de ponderación.

#### Scenario: Creación desde Preset de Solucionario
- **WHEN** el docente selecciona el preset de solucionario
- **THEN** el lienzo se inicializa con encabezado institucional de pauta de corrección, directrices docentes y bloques modelo de preguntas y respuestas justificadas.

### Requirement: Manipulación Polimórfica de Bloques en el Lienzo
El sistema DEBE (SHALL) permitir añadir, editar, clonar, reordenar y eliminar bloques de cualquiera de los 11 tipos soportados manteniendo la inmutabilidad del estado, incluyendo la personalización de campos de identificación formal del estudiante.

#### Scenario: Reordenamiento vertical de un bloque
- **WHEN** el usuario presiona el control de subir o bajar en un bloque específico
- **THEN** la lista de bloques intercambia la posición del elemento sin alterar sus identificadores internos ni su contenido.

#### Scenario: Inserción de salto de página forzado
- **WHEN** el docente activa la opción `salto_pagina_antes` en un bloque de pregunta o rúbrica
- **THEN** el compilador PDF fuerza el inicio de una nueva página antes de renderizar dicho bloque.

#### Scenario: Configuración de campo de matrícula en bloque de estudiante
- **WHEN** el docente activa la opción `mostrar_matricula` en el bloque `DATOS_ESTUDIANTE`
- **THEN** el bloque actualiza su payload a `{ mostrar_matricula: true }` y el compilador/renderizador PDF dibuja la línea formal de Matrícula en el recuadro formal del examen.

### Requirement: Autoguardado y Recuperación de Borradores Locales
El sistema DEBE (SHALL) persistir automáticamente los cambios en el almacenamiento local del navegador para prevenir la pérdida de trabajo ante cierres accidentales.

#### Scenario: Detección y restauración de borrador tras reinicio
- **WHEN** un docente reabre el editor y existe un borrador no sincronizado guardado en `localStorage`
- **THEN** el sistema despliega el `DraftRecoveryBanner` con la marca de tiempo correspondiente y permite restaurar el documento al estado exacto previo al cierre.

#### Scenario: Expiración de borradores obsoletos
- **WHEN** se consulta un borrador local cuya antigüedad supera los 7 días
- **THEN** el sistema purga la clave de `localStorage` y carga la versión oficial desde el servidor.

---

### Requirement: Previsualización en Tiempo Real mediante Renderizado Canvas
El sistema DEBE (SHALL) generar una vista previa del documento compilado reflejando las modificaciones en tiempo real mediante un visor Canvas de alta resolución.

#### Scenario: Modificación de contenido con vista previa activa
- **WHEN** el usuario altera el texto de una pregunta o agrega un nivel a la rúbrica
- **THEN** el hook `useTemplatePdfPreview` re-compila el PDF en segundo plano de forma temporizada (*debounced*) y actualiza las páginas renderizadas en el lienzo Canvas.

---

### Requirement: Compilación y Persistencia Atómica a PDF Vectorial
El sistema DEBE (SHALL) garantizar la atomicidad en el guardado de la plantilla, sincronizando el archivo binario PDF en el bucket privado y el árbol JSON en la base de datos.

#### Scenario: Guardado exitoso de instrumento
- **WHEN** el docente confirma el guardado del documento
- **THEN** se compila el PDF vectorial, se suben las rutas activa y `_raw.pdf` al bucket `material-evaluaciones`, se actualiza `tabla_archivo.datos_plantilla` y se limpia el borrador local.

---

### Requirement: Soporte para Estampado de Código QR en Instrumentos
El sistema DEBE (SHALL) permitir integrar el código QR de acceso a la evaluación en el PDF del instrumento mediante configuración posterior en `FileSettingsModal`, manteniendo `TemplateEditor` enfocado en la edición de contenido.

#### Scenario: Estampado posterior de QR sobre plantilla guardada
- **WHEN** el docente abre `FileSettingsModal.tsx` sobre una plantilla ya guardada y activa el estampado QR en una esquina (`TOP_RIGHT`, `TOP_LEFT`, `BOTTOM_RIGHT`, `BOTTOM_LEFT`)
- **THEN** `FileService.reprocessPdfQr` recupera el respaldo `_raw.pdf`, estampa el QR con `?src=qr` vía `QrPdfService` y actualiza la versión activa en Storage sin alterar el contenido JSON.

---

### Requirement: Detección y Prevención de Pérdida de Cambios no Guardados
El sistema DEBE (SHALL) interceptar los intentos de navegación cuando existan discrepancias entre el estado en memoria y la última versión guardada.

#### Scenario: Usuario intenta abandonar la página con cambios pendientes
- **WHEN** el docente presiona el botón de volver atrás o intenta navegar a otra ruta teniendo modificaciones no persistidas
- **THEN** se despliega el modal `UnsavedChangesModal` bloqueando la navegación hasta que el usuario decida explícitamente guardar o descartar.

---

### Requirement: Soporte y Renderizado de Plantillas de Tipo Solucionario
El sistema DEBE (SHALL) reconocer `'SOLUCIONARIO'` como tipo válido de plantilla en `DocumentoPlantillaJSON`, permitiendo su edición visual mediante bloques pedagógicos estándar (`ITEM_PREGUNTA`, `CODIGO_FUENTE`, `TEXTO_LIBRE`) y su compilación fiel a PDF vectorial.

#### Scenario: Carga y edición de documento de tipo Solucionario
- **WHEN** el docente abre en `TemplateEditor` un documento generado con `tipo_plantilla = 'SOLUCIONARIO'`
- **THEN** el editor carga los bloques de preguntas y soluciones, permitiendo su modificación e inserción de nuevos bloques sin errores de validación de esquema.

### Requirement: Selección Dinámica de Columnas en Matriz de Rúbrica
El bloque `MATRIZ_RUBRICA` DEBE (SHALL) proveer un control interactivo que permita al docente seleccionar la cantidad de niveles de desempeño en un rango restringido entre 3 y 7 columnas inclusive.

#### Scenario: Cambio en la cantidad de columnas de la rúbrica
- **WHEN** el docente selecciona una nueva cantidad de columnas (entre 3 y 7) en el selector del bloque de rúbrica
- **THEN** el sistema regenera la lista de niveles cargando los títulos y rangos de nota predefinidos según la escala institucional correspondiente a dicha cardinalidad, manteniendo la posibilidad de editar sus textos manualmente.

#### Scenario: Preservación de descriptores al redimensionar columnas
- **WHEN** el docente cambia la cantidad de columnas de la rúbrica
- **THEN** los criterios de evaluación existentes conservan sus descripciones en los niveles que se mantienen activos, inicializando descripciones base o vacías en columnas añadidas y descartando las columnas recortadas.

#### Scenario: Restricción de límites de cardinalidad
- **WHEN** se intenta definir una cantidad de columnas inferior a 3 o superior a 7
- **THEN** la interfaz bloquea la selección e impide la persistencia de rúbricas con un número inválido de niveles.

### Requirement: Compilación Vectorial de Rúbricas con Columnas Flexibles
El compilador PDF DEBE (SHALL) calcular dinámicamente el ancho proporcional de cada columna de nivel de desempeño en base al total de niveles presentes (3 a 7), asegurando legibilidad tipográfica y distribución balanceada sin desbordes de página.

#### Scenario: Compilación de rúbrica de 3 a 7 columnas en PDF
- **WHEN** se compila un documento que contiene un bloque `MATRIZ_RUBRICA` con entre 3 y 7 niveles en hoja A4 o Letter
- **THEN** el compilador distribuye el ancho horizontal total entre el nombre del criterio, las columnas de niveles calculadas dinámicamente y la columna de peso si está activa, evitando truncamientos o saltos ilegibles.

## 6. Hallazgos de Auditoría y Deuda Técnica (Audit Log)

- [ ] **DEBT-TPL-01 (Soporte Nativo de Fórmulas Matemáticas LaTeX en PDF):** `@react-pdf/renderer` no interpreta expresiones matemáticas en LaTeX de forma nativa. Para certámenes de ciencias e ingeniería, se requiere implementar un componente puente que renderice fórmulas LaTeX a vectores SVG incrustables en los bloques de preguntas.
- [ ] **DEBT-TPL-02 (Exportación Multi-formato DOCX/LaTeX):** El editor compila exclusivamente a PDF vectorial. Docentes de cátedras técnicas han solicitado la posibilidad de exportar el documento estructurado a código LaTeX crudo o documentos Microsoft Word (.docx).
- [ ] **DEBT-TPL-03 (Virtualización de Bloques en Documentos Extensos):** En evaluaciones con más de 25 ítems y múltiples sub-incisos, el renderizado de todos los formularios de bloques en el DOM cliente genera una ligera degradación de rendimiento. Se sugiere virtualizar la lista en `BlockEditorList.tsx`.

---

## 7. Mapeo de Código Fuente (Code Map)

- **Contratos y Modelos de Datos:**
  - [`frontend/src/core/types/template.types.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/types/template.types.ts): Definición de `DocumentoPlantillaJSON`, payloads y tipos de bloques (sin `mostrar_firma` en `DatosEstudianteContenido`, preservando `mostrar_firma_evaluador` en `TablaListaCotejo`).
  - [`frontend/src/services/documents/templatePresets.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/documents/templatePresets.ts): Generadores de los 4 presets iniciales (`crearPresetPrueba`, `crearPresetRubrica`, `crearPresetPautaCotejo`, `crearPresetSolucionario`).
  - [`frontend/src/core/utils/templateNaming.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/templateNaming.ts): Generación de nombres descriptivos por defecto (`generarNombrePorDefecto`).
- **Servicios de Compilación y Almacenamiento:**
  - [`frontend/src/services/documents/TemplateService.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/services/documents/TemplateService.ts): Compilación a Blob con `@react-pdf/renderer`, guardado atómico dual con rollback `[storagePath, rawStoragePath]` en `INSERT`/`UPDATE`, y lectura de borradores.
  - [`frontend/src/core/utils/templateDraftStorage.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/core/utils/templateDraftStorage.ts): Mecanismo de persistencia local en `localStorage`.
- **Hooks de Gestión de Estado y Vista Previa:**
  - [`frontend/src/components/plantillas/hooks/useTemplateDocument.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/hooks/useTemplateDocument.ts): Gestión de estado basada en `useState` y operaciones inmutables sobre el árbol de bloques.
  - [`frontend/src/components/plantillas/hooks/useTemplateAutoSave.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/hooks/useTemplateAutoSave.ts): Autoguardado periódico en cliente (debounce `600ms`) y comparación por snapshot JSON.
  - [`frontend/src/components/plantillas/hooks/useTemplatePdfPreview.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/hooks/useTemplatePdfPreview.ts): Compilación debounced en segundo plano.
- **Páginas Astro y Componentes de Interfaz:**
  - [`frontend/src/pages/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/plantillas/index.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/plantillas/index.astro): Galería de selección de los 4 presets de plantillas.
  - [`frontend/src/pages/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/plantilla/index.astro`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/pages/docente/curso/[id_curso]/evaluacion/[id_evaluacion]/plantilla/index.astro): Página contenedora del editor visual (`client:only="react"`).
  - [`frontend/src/components/plantillas/TemplateEditor.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/TemplateEditor.tsx): Vista principal de edición en doble panel (Editor / Preview) con autoguardado inicial (`isInitialSaving`).
  - [`frontend/src/components/plantillas/PlantillasView.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/PlantillasView.tsx): Galería interactiva de 4 tarjetas de presets para crear nuevos instrumentos.
  - [`frontend/src/components/plantillas/components/TemplateHeader.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/components/TemplateHeader.tsx): Barra superior del editor (título editable, acciones de guardado y retorno; limpia de props muertas `UX-05`).
  - [`frontend/src/components/plantillas/components/PdfPreviewPane.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/components/PdfPreviewPane.tsx): Panel derecho de previsualización PDF.
  - [`frontend/src/components/plantillas/AddBlockMenu.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/AddBlockMenu.tsx): Menú de inserción de los 11 tipos de bloques polimórficos.
  - [`frontend/src/components/plantillas/components/BlockEditorList.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/components/BlockEditorList.tsx): Lista ordenable de bloques con controles contextuales.
  - Formularios de Bloques: [`frontend/src/components/plantillas/bloques/`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/bloques) (`ItemPreguntaBloque`, `MatrizRubricaBloque`, `TablaListaCotejoBloque`, `CodigoFuenteBloque`, `EncabezadoBloque`, etc.).
- **Motor de Renderizado PDF:**
  - [`frontend/src/components/plantillas/pdf/DocumentoPdfRenderer.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/pdf/DocumentoPdfRenderer.tsx): Componente raíz `@react-pdf/renderer`.
  - [`frontend/src/components/plantillas/pdf/PdfCanvasViewer.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/pdf/PdfCanvasViewer.tsx): Visor Canvas `pdfjs-dist` (chunk `vendor-pdf`) con zoom y paginación rápida.
  - Bloques PDF: [`frontend/src/components/plantillas/pdf/blocks/`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/pdf/blocks) (`PdfItemPregunta`, `PdfMatrizRubrica`, `PdfTablaCotejo`, `PdfCodigoFuente`, etc.).
- **Persistencia en Base de Datos:**
  - [`backend/dev/schema.sql`](file:///c:/Users/nikoc/Desktop/Github/smarteval/backend/dev/schema.sql): Columna `datos_plantilla JSONB` en `tabla_archivo` y restricción `chk_archivo_datos_plantilla`.
