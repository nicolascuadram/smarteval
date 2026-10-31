import React, { useState } from 'react';
import type { Archivo } from '@core/types/database.types';
import {
    DownloadIcon,
    VideoIcon,
    FileTextIcon,
    AlertCircleIcon,
} from '@components/icons/react/Icons';

interface MediaAdapterProps {
    file: Archivo;
    url: string;
}

/**
 * Adaptador de imagen con soporte adaptativo, superficie de contraste oscuro y manejo de estados.
 */
export const ImageViewerAdapter: React.FC<MediaAdapterProps> = ({ file, url }) => {
    const [loading, setLoading] = useState(true);
    const [hasError, setHasError] = useState(false);

    if (hasError) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-heading text-surface select-none">
                <div className="max-w-md w-full bg-surface/5 border border-surface/10 rounded-2xl p-6 sm:p-8 flex flex-col items-center gap-4">
                    <div className="p-3 bg-error/15 text-error rounded-xl">
                        <AlertCircleIcon size={28} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <h3 className="text-base font-semibold text-surface">
                            No se pudo cargar la imagen
                        </h3>
                        <p className="text-xs text-secondary/80">
                            El archivo no pudo ser renderizado en pantalla. Puedes descargarlo a tu dispositivo.
                        </p>
                    </div>
                    <a
                        href={`${url}?download=1`}
                        download={file.nombre}
                        className="btn btn-primary w-full min-h-[44px] px-4 py-2 flex items-center justify-center gap-2 text-xs font-semibold rounded-xl cursor-pointer"
                    >
                        <DownloadIcon size={16} />
                        <span>Descargar imagen</span>
                    </a>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 w-full h-full min-h-0 flex items-center justify-center p-4 sm:p-6 bg-heading/95 overflow-auto relative">
            {loading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-secondary/80 z-10">
                    <div className="w-6 h-6 border-2 border-secondary/30 border-t-secondary rounded-full animate-spin" />
                    <span className="text-xs">Cargando imagen...</span>
                </div>
            )}
            <img
                src={url}
                alt={file.nombre}
                onLoad={() => setLoading(false)}
                onError={() => {
                    setLoading(false);
                    setHasError(true);
                }}
                className={`max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl transition-opacity duration-200 select-none ${
                    loading ? 'opacity-0' : 'opacity-100'
                }`}
            />
        </div>
    );
};

/**
 * Adaptador de video HTML5 con controles completos y atributo mandatorio playsinline para iOS/Android.
 */
export const VideoViewerAdapter: React.FC<MediaAdapterProps> = ({ file, url }) => {
    return (
        <div className="flex-1 w-full h-full min-h-0 flex items-center justify-center p-4 sm:p-6 bg-heading/95">
            <div className="w-full max-w-4xl max-h-[85vh] flex flex-col items-center justify-center bg-black rounded-2xl overflow-hidden shadow-2xl border border-surface/10">
                <video
                    src={url}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full max-h-[80vh] object-contain focus:outline-none"
                >
                    <p className="text-xs text-surface p-4 text-center">
                        Tu navegador no soporta la reproducción de video HTML5.{' '}
                        <a href={`${url}?download=1`} download={file.nombre} className="text-primary underline">
                            Descarga el video aquí
                        </a>.
                    </p>
                </video>
            </div>
        </div>
    );
};

/**
 * Adaptador de audio HTML5 con tarjeta informativa y controles accesibles.
 */
export const AudioViewerAdapter: React.FC<MediaAdapterProps> = ({ file, url }) => {
    return (
        <div className="flex-1 w-full h-full min-h-0 flex items-center justify-center p-4 sm:p-6 bg-heading/95">
            <div className="w-full max-w-md bg-surface rounded-2xl border border-border p-6 sm:p-8 flex flex-col items-center gap-6 shadow-2xl">
                <div className="w-16 h-16 rounded-2xl bg-secondary/60 text-primary flex items-center justify-center shadow-xs">
                    <VideoIcon size={32} />
                </div>

                <div className="text-center w-full min-w-0">
                    <h3 className="text-base sm:text-lg font-bold text-heading truncate" title={file.nombre}>
                        {file.nombre}
                    </h3>
                    <p className="text-xs text-neutral mt-1">
                        Archivo de audio pedagógico
                    </p>
                </div>

                <div className="w-full flex flex-col gap-2">
                    <audio
                        src={url}
                        controls
                        preload="metadata"
                        className="w-full focus:outline-none focus:ring-2 focus:ring-primary rounded-lg"
                    >
                        <p className="text-xs text-neutral text-center">
                            Tu navegador no soporta reproducción de audio HTML5.
                        </p>
                    </audio>
                </div>

                <a
                    href={`${url}?download=1`}
                    download={file.nombre}
                    className="btn btn-secondary w-full min-h-[44px] px-4 py-2 flex items-center justify-center gap-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                    <DownloadIcon size={16} />
                    <span>Descargar archivo de audio</span>
                </a>
            </div>
        </div>
    );
};

/**
 * Tarjeta de respaldo para formatos que no se pueden previsualizar en el navegador.
 */
export const FallbackDownloadCard: React.FC<MediaAdapterProps> = ({ file, url }) => {
    return (
        <div className="flex-1 w-full h-full min-h-0 flex items-center justify-center p-4 sm:p-6 bg-heading/95">
            <div className="w-full max-w-md bg-surface rounded-2xl border border-border p-6 sm:p-8 flex flex-col items-center gap-5 text-center shadow-2xl">
                <div className="w-16 h-16 rounded-2xl bg-secondary/50 text-primary flex items-center justify-center shadow-xs">
                    <FileTextIcon size={32} />
                </div>

                <div className="flex flex-col gap-1 w-full min-w-0">
                    <h3 className="text-base sm:text-lg font-bold text-heading truncate" title={file.nombre}>
                        {file.nombre}
                    </h3>
                    <p className="text-xs text-neutral">
                        Este formato de archivo ({file.tipo_mime || 'documento'}) no cuenta con previsualizador directo en el navegador.
                    </p>
                </div>

                <div className="w-full pt-2 border-t border-border/60 flex flex-col gap-3">
                    <a
                        href={file.storage_path.startsWith('http') ? file.storage_path : `${url}?download=1`}
                        download={file.nombre}
                        target={file.storage_path.startsWith('http') ? '_blank' : undefined}
                        rel={file.storage_path.startsWith('http') ? 'noopener noreferrer' : undefined}
                        className="btn btn-primary w-full min-h-[44px] px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-semibold rounded-xl cursor-pointer shadow-2xs"
                    >
                        <DownloadIcon size={16} />
                        <span>Descargar documento</span>
                    </a>
                    <span className="text-micro text-placeholder">
                        Descarga el archivo para abrirlo con el programa correspondiente de tu equipo.
                    </span>
                </div>
            </div>
        </div>
    );
};
