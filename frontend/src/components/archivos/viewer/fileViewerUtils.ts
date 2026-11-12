import type { Archivo } from '@core/types/database.types';

export type FileViewerType = 'pdf' | 'image' | 'video' | 'audio' | 'external-video' | 'fallback';

export interface FileTypeResolution {
    type: FileViewerType;
    mime: string;
    url: string;
    isExternal: boolean;
    externalEmbedUrl?: string | null;
}

export interface FileViewerProps {
    file: Archivo | null;
    isOpen: boolean;
    onClose: () => void;
    /** Endpoint base para descargar u obtener el binario (ej: /api/archivos o /api/docente/archivos) */
    apiEndpoint?: string;
    /** Título opcional de la evaluación contenedora para la miga de pan o contexto */
    evaluationTitle?: string;
}

/**
 * Resuelve el tipo de visualizador adecuado para un archivo académico
 * analizando su URL, origen, tipo MIME o extensión de archivo.
 */
export function resolveFileType(file: Archivo, apiEndpoint = '/api/archivos'): FileTypeResolution {
    const rawStoragePath = (file.storage_path || '').trim();
    const isHttpUrl = rawStoragePath.startsWith('http://') || rawStoragePath.startsWith('https://');
    const rawMime = (file.tipo_mime || '').toLowerCase().trim();
    const fileName = (file.nombre || '').toLowerCase();

    // 1. Detección de video externo (YouTube o Vimeo)
    if (isHttpUrl || rawMime.includes('youtube') || rawMime.includes('vimeo')) {
        const urlToCheck = isHttpUrl ? rawStoragePath : fileName;

        // YouTube
        const ytMatch = urlToCheck.match(
            /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
        );
        if (ytMatch) {
            return {
                type: 'external-video',
                mime: 'video/youtube',
                url: urlToCheck,
                isExternal: true,
                externalEmbedUrl: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`,
            };
        }

        // Vimeo
        const vimeoMatch = urlToCheck.match(
            /vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|album\/(\d+)\/video\/|video\/|)(\d+)/
        );
        if (vimeoMatch && vimeoMatch[3]) {
            return {
                type: 'external-video',
                mime: 'video/vimeo',
                url: urlToCheck,
                isExternal: true,
                externalEmbedUrl: `https://player.vimeo.com/video/${vimeoMatch[3]}`,
            };
        }

        // Enlace web general si es http/https pero no YouTube/Vimeo
        if (isHttpUrl) {
            return {
                type: 'fallback',
                mime: rawMime || 'application/octet-stream',
                url: rawStoragePath,
                isExternal: true,
                externalEmbedUrl: null,
            };
        }
    }

    const sourceUrl = `${apiEndpoint}/${file.id}`;

    // 2. Documento PDF
    if (rawMime.includes('pdf') || fileName.endsWith('.pdf')) {
        return {
            type: 'pdf',
            mime: 'application/pdf',
            url: sourceUrl,
            isExternal: false,
        };
    }

    // 3. Imágenes (PNG, JPG, JPEG, WEBP, SVG, GIF)
    if (
        rawMime.startsWith('image/') ||
        /\.(png|jpe?g|webp|svg|gif|bmp|avif)$/.test(fileName)
    ) {
        return {
            type: 'image',
            mime: rawMime || 'image/jpeg',
            url: sourceUrl,
            isExternal: false,
        };
    }

    // 4. Video local nativo (MP4, WebM, OGG)
    if (
        rawMime.startsWith('video/') ||
        /\.(mp4|webm|ogv)$/.test(fileName)
    ) {
        return {
            type: 'video',
            mime: rawMime || 'video/mp4',
            url: sourceUrl,
            isExternal: false,
        };
    }

    // 5. Audio nativo (MP3, WAV, OGG, M4A, AAC)
    if (
        rawMime.startsWith('audio/') ||
        /\.(mp3|wav|ogg|m4a|aac)$/.test(fileName)
    ) {
        return {
            type: 'audio',
            mime: rawMime || 'audio/mpeg',
            url: sourceUrl,
            isExternal: false,
        };
    }

    // 6. Formato no previsualizable en navegador (Word, Excel, ZIP, etc.)
    return {
        type: 'fallback',
        mime: rawMime || 'application/octet-stream',
        url: sourceUrl,
        isExternal: false,
    };
}

/**
 * Obtiene la etiqueta y estilo semántico para el badge de formato
 */
export function getFormatBadgeInfo(
    type: FileViewerType,
    mime?: string,
    filename?: string
): { label: string; className: string } {
    switch (type) {
        case 'pdf':
            return {
                label: 'PDF',
                className: 'bg-primary/10 text-primary border border-primary/20',
            };
        case 'image':
            return {
                label: 'IMAGEN',
                className: 'bg-secondary/60 text-heading border border-secondary',
            };
        case 'video':
            return {
                label: 'VIDEO',
                className: 'bg-primary/15 text-primary border border-primary/25',
            };
        case 'external-video':
            return {
                label: 'VIDEO WEB',
                className: 'bg-tertiary text-primary border border-primary/20',
            };
        case 'audio':
            return {
                label: 'AUDIO',
                className: 'bg-secondary/40 text-heading border border-secondary/60',
            };
        case 'fallback':
        default: {
            const rawMime = (mime || '').toLowerCase();
            const rawName = (filename || '').toLowerCase();

            let label = 'ARCHIVO';
            if (rawMime.includes('word') || rawName.endsWith('.docx') || rawName.endsWith('.doc')) {
                label = 'WORD';
            } else if (
                rawMime.includes('presentation') ||
                rawMime.includes('powerpoint') ||
                rawName.endsWith('.pptx') ||
                rawName.endsWith('.ppt')
            ) {
                label = 'PPTX';
            } else if (
                rawMime.includes('spreadsheet') ||
                rawMime.includes('excel') ||
                rawName.endsWith('.xlsx') ||
                rawName.endsWith('.xls')
            ) {
                label = 'EXCEL';
            } else if (rawMime.includes('zip') || rawName.endsWith('.zip')) {
                label = 'ZIP';
            } else if (rawMime.includes('rar') || rawName.endsWith('.rar')) {
                label = 'RAR';
            } else if (rawMime.includes('tar') || rawName.endsWith('.tar') || rawName.endsWith('.gz')) {
                label = 'TAR';
            } else if (
                /\.(py|java|c|cpp|cs|js|ts|jsx|tsx|sql|html|css|r|sh)$/.test(rawName) ||
                rawMime.includes('javascript') ||
                rawMime.includes('typescript') ||
                rawMime.includes('sql')
            ) {
                label = 'CÓDIGO';
            } else if (rawMime.includes('text') || /\.(txt|md|csv)$/.test(rawName)) {
                label = 'TEXTO';
            } else if (mime && mime.includes('/')) {
                const sub = mime.split('/')[1] || '';
                label = sub.toUpperCase().slice(0, 8);
            } else if (filename && filename.includes('.')) {
                const ext = filename.split('.').pop() || '';
                label = ext.toUpperCase().slice(0, 8);
            }

            return {
                label,
                className: 'bg-surface/80 text-neutral border border-border',
            };
        }
    }
}
