# Design: Arquitectura del Visor de Material Académico In-App Multi-Formato

## Context

Actualmente, SmartEval distribuye material pedagógico mediante enlaces que apuntan a endpoints proxy (`/api/archivos/[id]` para estudiantes y `/api/docente/archivos/[id]` para profesores). La vista pública de evaluación [`EvaluationAccessGuard.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/evaluaciones/EvaluationAccessGuard.tsx) y la consola de gestión [`FilesTable.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/archivos/FilesTable.tsx) usan enlaces con `target="_blank"`, lo que en dispositivos móviles y PWAs instaladas rompe el contexto de la aplicación y la pila de historial del navegador.

Véase [`proposal.md`](file:///c:/Users/nikoc/Desktop/Github/smarteval/openspec/changes/in-app-file-viewer/proposal.md) para la justificación y motivación detallada.

---

## Goals / Non-Goals

**Goals:**
- Proveer un componente de visualización inmersivo in-app a pantalla completa (`FileViewerModal`) adaptable a móviles y escritorio.
- Soporte nativo para PDFs (con zoom y alta resolución canvas), imágenes, videos locales, audios y videos externos (YouTube / Vimeo).
- Interceptar la navegación del dispositivo móvil mediante la `History API` (`pushState` y evento `popstate`), de modo que el botón físico o gesto de retroceso del teléfono cierre el visor sin salir de la evaluación ni de la PWA.
- Bloquear el desplazamiento de fondo del documento (`body scroll lock`) y ofrecer atajos de teclado accesibles (`Escape`).
- Ofrecer acción directa de descarga como alternativa o respaldo.

**Non-Goals:**
- No se implementa edición, dibujo ni anotación sobre los PDFs (es un visor de lectura académica).
- No se modifican los endpoints backend de almacenamiento ni las cabeceras de streaming.
- No se añaden nuevas librerías pesadas al bundle (se reutiliza `pdfjs-dist` ya instalado).

---

## Architectural Decisions

```mermaid
flowchart TD
    subgraph UI["Capa de Presentación"]
        A["EvaluationAccessGuard / FilesTable"] -->|Selecciona archivo| B["FileViewerModal (Overlay Fixed z-50)"]
        B --> C["Top Navigation Bar"]
        B --> D["Format Adapter Switcher"]
    end

    subgraph Adapters["Sub-Visores Especializados"]
        D -->|application/pdf| D1["PdfViewerAdapter (PdfCanvasViewer)"]
        D -->|image/*| D2["ImageViewerAdapter (zoom / fit)"]
        D -->|video/*| D3["VideoViewerAdapter (HTML5 + playsinline)"]
        D -->|audio/*| D4["AudioViewerAdapter (Audio Player)"]
        D -->|YouTube / Vimeo| D5["ExternalEmbedAdapter (sandboxed iframe)"]
        D -->|Otro formato| D6["FallbackDownloadCard"]
    end

    subgraph Navigation["Control de Historial y Ciclo de Vida"]
        B -->|onMount| N1["history.pushState({ viewer: true })"]
        N1 --> N2["Escucha 'popstate' y 'keydown:Escape'"]
        N2 -->|Disparo de retroceso| N3["onClose() -> Desmonta modal suavemente"]
    end
```

### Decisión 1: Sincronización con History API mediante `pushState` y `popstate`
- **Elección:** Al abrir `FileViewerModal`, se ejecuta `window.history.pushState({ smartevalViewer: true, fileId: file.id }, '', window.location.href)`. Un efecto de React escucha el evento `popstate`. Si el usuario pulsa el botón físico "Atrás" de Android o realiza el gesto swipe de retroceso en iOS/Android, el evento se captura, cerrando el visor sin navegar fuera de `/e/[id]`. Si el usuario hace clic en el botón "Volver a la evaluación" o en la "X", se ejecuta `window.history.back()`, asegurando que la pila de historial quede limpia.
- **Alternativas consideradas:**
  - *No alterar el historial:* El botón físico de Android cierra la PWA por completo o regresa al home del teléfono (problema reportado actualmente).
  - *Usar fragmentos Hash (`#viewer`):* Funciona pero ensucia la URL visible y puede colisionar con routers internos de Astro/React. El estado `pushState` en memoria es más limpio y transparente.

### Decisión 2: Reutilización del motor de renderizado PDF existente (`PdfCanvasViewer`)
- **Elección:** SmartEval ya dispone de una implementación madura en [`PdfCanvasViewer.tsx`](file:///c:/Users/nikoc/Desktop/Github/smarteval/frontend/src/components/plantillas/pdf/PdfCanvasViewer.tsx) que utiliza `pdfjs-dist` con un worker dedicado local configurado en Vite (`manualChunks: 'vendor-pdf'`). Dicha implementación ya gestiona:
  - Renderizado nítido en canvas con `devicePixelRatio`.
  - Cancelación de tareas de renderizado concurrentes (`RenderTask.cancel()`).
  - Ajuste responsivo al ancho de pantalla en móviles (`autoFitWidth`).
  - Navegación y memoria de posición de scroll.
- **Alternativas consideradas:**
  - *Usar `<iframe src="/api/archivos/[id]">`:* En navegadores móviles modernos e iOS Safari, los iframes con PDFs no soportan zoom adecuado, renderizan únicamente la primera página o descargan el archivo en segundo plano.

### Decisión 3: Embed seguro para videos externos (YouTube / Vimeo)
- **Elección:** Cuando `archivo.storage_path` comienza con `http://` o `https://`, el adaptador parsea la URL:
  - YouTube: Extrae el ID del video y renderiza un `iframe` responsivo (16:9) apuntando a `https://www.youtube-nocookie.com/embed/${videoId}` con atributos `allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"`.
  - Vimeo: Extrae el ID y apunta a `https://player.vimeo.com/video/${videoId}`.
  - Esto evita que el estudiante sea redirigido forzosamente a la aplicación nativa de YouTube, previniendo distracciones algorítmicas y preservando su atención en el contexto de aula.

### Decisión 4: Atributo `playsinline` obligatorio en reproducción de Video HTML5
- **Elección:** En iOS y varios navegadores Android, reproducir un video sin `playsinline` fuerza el reproductor nativo del sistema operativo en pantalla completa, interceptando la pila de ventanas y provocando que al salir del video se pierda la sesión. Con `playsinline controls`, el video permanece embebido dentro del modal de SmartEval.

---

## Contratos de Datos e Interfaces (TypeScript)

```typescript
export interface FileViewerProps {
    file: Archivo | null;
    isOpen: boolean;
    onClose: () => void;
    /** Endpoint base para descargar u obtener el binario (ej: /api/archivos o /api/docente/archivos) */
    apiEndpoint?: string;
    /** Título opcional de la evaluación contenedora para la miga de pan */
    evaluationTitle?: string;
}

export type FileViewerType = 'pdf' | 'image' | 'video' | 'audio' | 'external-video' | 'fallback';

export interface FileTypeResolution {
    type: FileViewerType;
    mime: string;
    url: string;
    isExternal: boolean;
    externalEmbedUrl?: string | null;
}
```

### Algoritmo de Resolución de Tipo de Archivo:
```typescript
export function resolveFileType(file: Archivo, apiEndpoint = '/api/archivos'): FileTypeResolution {
    const isExternal = file.storage_path.startsWith('http://') || file.storage_path.startsWith('https://');
    
    if (isExternal) {
        const ytMatch = file.storage_path.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
        if (ytMatch) {
            return {
                type: 'external-video',
                mime: 'video/youtube',
                url: file.storage_path,
                isExternal: true,
                externalEmbedUrl: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`
            };
        }
        const vimeoMatch = file.storage_path.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|)(\d+)/);
        if (vimeoMatch) {
            return {
                type: 'external-video',
                mime: 'video/vimeo',
                url: file.storage_path,
                isExternal: true,
                externalEmbedUrl: `https://player.vimeo.com/video/${vimeoMatch[3]}`
            };
        }
    }

    const mime = (file.tipo_mime || '').toLowerCase();
    const sourceUrl = `${apiEndpoint}/${file.id}`;

    if (mime.includes('pdf')) {
        return { type: 'pdf', mime, url: sourceUrl, isExternal: false };
    }
    if (mime.startsWith('image/')) {
        return { type: 'image', mime, url: sourceUrl, isExternal: false };
    }
    if (mime.startsWith('video/')) {
        return { type: 'video', mime, url: sourceUrl, isExternal: false };
    }
    if (mime.startsWith('audio/')) {
        return { type: 'audio', mime, url: sourceUrl, isExternal: false };
    }

    return { type: 'fallback', mime, url: sourceUrl, isExternal: false };
}
```

---

## Database & RLS Impact Analysis

- **Esquema de Base de Datos:** Cero modificaciones requeridas. Las tablas `tabla_archivo` y `tabla_evaluacion` cuentan con todos los campos necesarios (`id`, `nombre`, `tipo_mime`, `storage_path`, `tipo_documento`).
- **Políticas RLS:** Sin alteraciones. La autenticación y autorización se resuelven a través de los endpoints proxy existentes en Astro (`/api/archivos/[id]` y `/api/docente/archivos/[id]`).

---

## Risks / Trade-offs

- **[Riesgo: Múltiples estados en la History API al abrir y cerrar archivos repetidamente]**  
  *Mitigación:* Se utiliza una bandera ref `hasPushedHistoryRef` para garantizar que cada apertura realice exactamente un `pushState`, y que tanto el evento `popstate` como la acción manual de cerrar llamen a `window.history.back()` únicamente si dicho estado sigue activo, evitando desincronizaciones del historial del navegador.
- **[Riesgo: Descarga de PDFs pesados en conexiones móviles lentas]**  
  *Mitigación:* El adaptador de PDF incluye un estado de carga con spinner y mensaje de retroalimentación accesible ("Cargando documento..."), además de un botón secundario para descarga directa en caso de que el estudiante prefiera guardarlo localmente.
- **[Riesgo: Pérdida de memoria por renderizados de canvas en documentos extensos]**  
  *Mitigación:* Se adopta el patrón ya probado en `PdfCanvasViewer` donde cada página (`PdfPageItem`) cancela su tarea de renderizado (`task.cancel()`) si el componente se desmonta o cambia el zoom.

---

## Migration Plan

1. Construir el componente utilitario y adaptadores de visualización en `frontend/src/components/archivos/viewer/`.
2. Integrar el visor en `EvaluationAccessGuard.tsx`, reemplazando el enlace `<a>` con `target="_blank"` por un botón interactivo.
3. Integrar el visor en `FilesTable.tsx` / `useFilesTable.ts` para que los docentes también disfruten de previsualización in-app unificada.
4. Validar suites de pruebas unitarias y de integración en Vitest.
5. Ejecutar `pnpm run design:detect` y `pnpm run build` para garantizar conformidad con los tokens de diseño y cero anti-patrones.
