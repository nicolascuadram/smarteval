# Proposal: Visor de Material Académico In-App Multi-Formato (in-app-file-viewer)

## Why

Actualmente, al acceder al repositorio de una evaluación (`/e/[id]`), los estudiantes intentan visualizar los archivos de estudio e instrumentos mediante el botón "Ver", el cual utiliza hipervínculos convencionales con `target="_blank"`. En dispositivos móviles y entornos PWA instalados (Standalone Webview), este comportamiento rompe el contexto de la aplicación, delegando el archivo a visores nativos externos del sistema operativo (Google Drive PDF Viewer, Samsung Notes, Acrobat) o abriendo una pestaña aislada de navegador. 

Esto provoca que se pierda la sesión visual de SmartEval, y al presionar el botón físico o gesto de "Atrás" del celular para volver a la prueba, el navegador móvil interpreta la acción como el cierre de la PWA o abandono del flujo, expulsando al estudiante a la pantalla de inicio del teléfono. Se requiere un visor in-app integrado que soporte múltiples formatos de forma inmersiva sin abandonar la evaluación, preservando la navegación y la experiencia de aula.

## What Changes

- **Sustitución de enlaces externos (`target="_blank"`) por visor in-app:** Reemplazo del comportamiento de apertura externa en [`EvaluationAccessGuard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx) y en la tabla docente [`FilesTable.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/FilesTable.tsx) por la invocación de un modal/overlay in-app.
- **Componente Visor Multimedia (`FileViewerModal`):** Creación de un overlay interactivo a pantalla completa que incluye cabecera académica con navegación "Volver a la evaluación", indicador de tipo/formato, descarga directa y botón de cierre.
- **Soporte Multi-Formato Integrado:**
  - **Documentos PDF:** Renderizado en cliente mediante canvas de alta resolución integrando [`PdfCanvasViewer.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/pdf/PdfCanvasViewer.tsx) con `pdfjs-dist` local empaquetado por Vite, permitiendo zoom responsivo, ajuste al ancho de pantalla móvil y scroll de páginas.
  - **Imágenes (PNG, JPG, WebP, SVG):** Visualizador responsivo con centrado, superficie de alto contraste y soporte de zoom.
  - **Videos Locales (MP4, WebM):** Reproductor nativo HTML5 con soporte de controles y atributo mandatorio `playsinline` para prevenir pantalla completa forzada del sistema operativo móvil.
  - **Videos Externos (YouTube, Vimeo):** Integración mediante `iframe` seguro (`youtube-nocookie.com` / `player.vimeo.com`) manteniendo al estudiante dentro de SmartEval sin distracciones externas.
  - **Audio (MP3, WAV, OGG):** Reproductor de audio accesible con barra de tiempo y metadatos del recurso.
  - **Fallback de Documentos:** Tarjeta informativa para formatos binarios no previsualizables con opción de descarga directa.
- **Manejo Nativo de Navegación Móvil (History API & Popstate):** Inyección de estado en el historial del navegador (`history.pushState`) al abrir un archivo y captura del evento `popstate` para asegurar que el botón físico o gesto de "Atrás" del celular cierre el visor sin salir de la evaluación ni de la PWA.
- **Bloqueo de Scroll y Foco:** Control de scroll de fondo (`overflow: hidden` en el documento) y atajo de teclado (`Escape`) para accesibilidad en escritorio.

## Capabilities

### Modified Capabilities
- `file-management`: Se expande la capacidad de entrega y consumo de archivos para contemplar la previsualización inmersiva in-app para estudiantes y gestores, especificando contratos de visualización por tipo MIME, manejo de enlaces externos en embebidos seguros, y resiliencia de navegación en PWA.

## Impact

- **Frontend:**
  - Creación de [`frontend/src/components/archivos/FileViewerModal.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/FileViewerModal.tsx) y subcomponentes visualizadores por formato.
  - Modificación de [`frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx) para asociar el botón "Ver" a la apertura del modal.
  - Modificación de [`frontend/src/components/archivos/useFilesTable.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/useFilesTable.ts) y [`FilesTable.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/FilesTable.tsx) para unificar la previsualización docente.
  - Reutilización de [`frontend/src/components/plantillas/pdf/PdfCanvasViewer.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/pdf/PdfCanvasViewer.tsx) y `pdfjs-dist`.
- **Backend / APIs:** Sin impacto ni modificaciones requeridas en los endpoints existentes (`/api/archivos/[id]` y `/api/docente/archivos/[id]` continúan sirviendo los streams y cabeceras MIME de forma idéntica).
- **Base de Datos / RLS:** Sin cambios en esquema ni migraciones SQL.
- **Dependencias:** No se añaden nuevas dependencias de npm/pnpm; se aprovechan las librerías ya presentes (`pdfjs-dist`, iconos SVG del proyecto, HTML5 nativo).

## Out of Scope

- Edición o anotación interactiva sobre los documentos PDF (responsabilidad fuera del visor de sólo lectura).
- Renderizado interactivo de formatos ofimáticos complejos propietarios (e.g. edición de DOCX o XLSX; estos usan descarga directa de fallback).
- Modificación de las políticas de visibilidad o de inyección de códigos QR en el backend.
