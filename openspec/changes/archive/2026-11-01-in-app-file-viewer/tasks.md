# Tasks: Implementación del Visor de Material Académico In-App (in-app-file-viewer)

## 1. Fundamentos y Componente Contenedor del Visor (`feature-developer`)

- [x] 1.1 Implementar `fileViewerUtils.ts` en `frontend/src/components/archivos/viewer/` con la función `resolveFileType` (detección de PDFs, imágenes, audio, video local y regex para URLs de YouTube y Vimeo), verificando con pruebas de tipado y casos de prueba aislados.
- [x] 1.2 Implementar el componente principal `FileViewerModal.tsx` en `frontend/src/components/archivos/viewer/` con overlay accesible (`fixed inset-0 z-50`), cabecera académica (botón "Volver a la evaluación", título truncado, badge de formato y botón de descarga), bloqueo de scroll en el `body`, atajo `Escape` y sincronización con `history.pushState` y evento `popstate`.

## 2. Adaptadores de Renderizado Multimedia (`feature-developer`)

- [x] 2.1 Implementar `PdfViewerAdapter.tsx` integrando el motor canvas de `PdfCanvasViewer.tsx` con descarga de Blob desde `/api/archivos/[id]`, manejo de estados de carga, ajuste responsivo al ancho de pantalla móvil y controles de zoom.
- [x] 2.2 Implementar adaptadores de imagen (`ImageViewerAdapter.tsx`) con superficie de alto contraste y centrado responsivo, video nativo (`VideoViewerAdapter.tsx`) con atributo mandatorio `playsinline controls`, y audio (`AudioViewerAdapter.tsx`) con información de metadatos.
- [x] 2.3 Implementar `ExternalEmbedAdapter.tsx` con iframe sandboxed responsivo (`16:9`) para URLs de YouTube (`youtube-nocookie.com/embed/...`) y Vimeo, y la tarjeta de fallback de descarga directa para tipos no reconocidos.

## 3. Integración en Flujo de Evaluación Estudiante y Consola Docente (`feature-developer`)

- [x] 3.1 Integrar `FileViewerModal` en [`frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx), sustituyendo el enlace externo `<a href="..." target="_blank">` del botón "Ver" por la apertura del visor in-app, manteniendo el botón "Descargar" como acción secundaria independiente.
- [x] 3.2 Conectar `FileViewerModal` en la consola docente [`frontend/src/components/archivos/FilesTable.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/FilesTable.tsx) y [`useFilesTable.ts`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/useFilesTable.ts) para permitir que los profesores previsualicen los archivos directamente en la app sin requerir apertura de pestañas secundarias.

## 4. Pruebas Automatizadas y Validación Técnica (`qa-tester` & `ui-ux-auditor`)

- [x] 4.1 Crear archivo de pruebas unitarias y de integración `frontend/test/components/FileViewerModal.test.tsx` en Vitest para validar:
  - Resolución correcta de tipos MIME y URLs de streaming.
  - Sincronización del historial (`history.pushState` al abrir y `popstate` al cerrar).
  - Cierre mediante teclado (`Escape`) y llamada al callback `onClose`.
- [x] 4.2 Ejecutar la batería completa de verificación:
  - `pnpm run test` (suite de Vitest pasando al 100%).
  - `pnpm run design:detect` (confirmando 0 anti-patrones estéticos).
  - `pnpm run build` / `pnpm exec astro check` (asegurando 0 errores de compilación y tipos).

## Workflow follow-up

- Archivar el cambio con `pnpm openspec archive in-app-file-viewer` tras completar la implementación y verificación.
