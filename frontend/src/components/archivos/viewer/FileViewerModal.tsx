import React, { useEffect, useRef, useCallback } from 'react';
import type { FileViewerProps } from './fileViewerUtils';
import { resolveFileType, getFormatBadgeInfo } from './fileViewerUtils';
import { PdfViewerAdapter } from './PdfViewerAdapter';
import {
    ImageViewerAdapter,
    VideoViewerAdapter,
    AudioViewerAdapter,
    FallbackDownloadCard,
} from './MediaViewerAdapters';
import { ExternalEmbedAdapter } from './ExternalEmbedAdapter';
import {
    ArrowLeftIcon,
    DownloadIcon,
    XIcon,
} from '@components/icons/react/Icons';

export const FileViewerModal: React.FC<FileViewerProps> = ({
    file,
    isOpen,
    onClose,
    apiEndpoint = '/api/archivos',
    evaluationTitle,
}) => {
    const pushedHistoryRef = useRef(false);

    // Cerrar manual asegurando revertir la entrada de la History API si se empujó
    const handleManualClose = useCallback(() => {
        if (pushedHistoryRef.current) {
            pushedHistoryRef.current = false;
            try {
                window.history.back();
            } catch (e) {
                console.warn('[FileViewerModal] Error en history.back():', e);
            }
        }
        onClose();
    }, [onClose]);

    // Gestión del bloqueo de scroll en el body
    useEffect(() => {
        if (!isOpen || !file) return;

        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            document.body.style.overflow = originalOverflow;
        };
    }, [isOpen, file]);

    // Sincronización con History API y tecla Escape
    useEffect(() => {
        if (!isOpen || !file) return;

        // Empujar un nuevo estado al historial para capturar el botón físico "Atrás" de Android / gestos móviles
        try {
            window.history.pushState(
                { smartevalViewer: true, fileId: file.id },
                '',
                window.location.href
            );
            pushedHistoryRef.current = true;
        } catch (e) {
            console.warn('[FileViewerModal] History pushState no soportado o bloqueado:', e);
            pushedHistoryRef.current = false;
        }

        const handlePopState = () => {
            // El usuario presionó el botón o gesto de retroceso del teléfono
            pushedHistoryRef.current = false;
            onClose();
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                handleManualClose();
            }
        };

        window.addEventListener('popstate', handlePopState);
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('popstate', handlePopState);
            window.removeEventListener('keydown', handleKeyDown);

            // Si se desmonta mientras la bandera sigue en true (por ejemplo navegación directa), limpiar
            if (pushedHistoryRef.current) {
                pushedHistoryRef.current = false;
                try {
                    window.history.back();
                } catch {
                    // Limpieza segura
                }
            }
        };
    }, [isOpen, file?.id, onClose, handleManualClose]);

    if (!isOpen || !file) {
        return null;
    }

    const resolution = resolveFileType(file, apiEndpoint);
    const badgeInfo = getFormatBadgeInfo(resolution.type, resolution.mime, file.nombre);
    const isExternalVideo = resolution.type === 'external-video';
    const downloadUrl = file.storage_path.startsWith('http')
        ? file.storage_path
        : `${resolution.url}?download=1`;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={`Visor de material académico: ${file.nombre}`}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex flex-col w-screen h-screen overflow-hidden select-none animate-in fade-in duration-200"
        >
            {/* Barra de navegación superior accesible */}
            <header className="w-full bg-heading border-b border-surface/10 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3 text-surface shrink-0 z-20">
                {/* Lado izquierdo: Botón volver + Título y Miga de pan */}
                <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
                    <button
                        type="button"
                        onClick={handleManualClose}
                        className="min-h-[44px] min-w-[44px] px-2.5 py-1.5 rounded-xl bg-surface/10 hover:bg-surface/20 active:bg-surface/30 text-surface flex items-center gap-1.5 cursor-pointer text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-heading"
                        aria-label="Volver a la evaluación y cerrar visor"
                        title="Volver (Esc)"
                    >
                        <ArrowLeftIcon size={18} />
                        <span className="hidden sm:inline">Volver</span>
                    </button>

                    <div className="flex flex-col min-w-0 pr-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <h2
                                className="text-xs sm:text-sm font-bold text-surface truncate"
                                title={file.nombre}
                            >
                                {file.nombre}
                            </h2>
                            <span
                                className={`px-1.5 py-0.5 text-badge font-extrabold uppercase rounded shrink-0 ${badgeInfo.className}`}
                            >
                                {badgeInfo.label}
                            </span>
                        </div>
                        {evaluationTitle && (
                            <span
                                className="text-micro text-secondary/70 truncate hidden sm:block"
                                title={evaluationTitle}
                            >
                                Evaluación: {evaluationTitle}
                            </span>
                        )}
                    </div>
                </div>

                {/* Lado derecho: Acciones (Descargar y Cerrar) */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    {!isExternalVideo && (
                        <a
                            href={downloadUrl}
                            download={file.nombre}
                            className="min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-xl bg-surface/10 hover:bg-surface/20 active:bg-surface/30 text-surface flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-heading"
                            title={`Descargar ${file.nombre}`}
                            aria-label={`Descargar archivo ${file.nombre}`}
                        >
                            <DownloadIcon size={16} />
                            <span className="hidden md:inline">Descargar</span>
                        </a>
                    )}

                    <button
                        type="button"
                        onClick={handleManualClose}
                        className="min-h-[44px] min-w-[44px] p-2 rounded-xl bg-surface/10 hover:bg-surface/20 active:bg-surface/30 text-surface flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-heading"
                        aria-label="Cerrar visor"
                        title="Cerrar (Esc)"
                    >
                        <XIcon size={18} />
                    </button>
                </div>
            </header>

            {/* Cuerpo del Visor con renderizador dinámico */}
            <main className="flex-1 w-full h-full min-h-0 flex flex-col relative overflow-hidden bg-heading/95">
                {resolution.type === 'pdf' && (
                    <PdfViewerAdapter file={file} url={resolution.url} />
                )}

                {resolution.type === 'image' && (
                    <ImageViewerAdapter file={file} url={resolution.url} />
                )}

                {resolution.type === 'video' && (
                    <VideoViewerAdapter file={file} url={resolution.url} />
                )}

                {resolution.type === 'audio' && (
                    <AudioViewerAdapter file={file} url={resolution.url} />
                )}

                {resolution.type === 'external-video' && (
                    <ExternalEmbedAdapter
                        file={file}
                        embedUrl={resolution.externalEmbedUrl || resolution.url}
                        originalUrl={resolution.url}
                    />
                )}

                {resolution.type === 'fallback' && (
                    <FallbackDownloadCard file={file} url={resolution.url} />
                )}
            </main>
        </div>
    );
};
