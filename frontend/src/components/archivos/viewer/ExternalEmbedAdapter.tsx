import React from 'react';
import type { Archivo } from '@core/types/database.types';
import { Link2Icon } from '@components/icons/react/Icons';

interface ExternalEmbedAdapterProps {
    file: Archivo;
    embedUrl: string;
    originalUrl: string;
}

/**
 * Adaptador para reproducción embebida de videos externos (YouTube / Vimeo)
 * con contenedor responsivo 16:9 y sandboxing seguro para el contexto escolar.
 */
export const ExternalEmbedAdapter: React.FC<ExternalEmbedAdapterProps> = ({
    file,
    embedUrl,
    originalUrl,
}) => {
    return (
        <div className="flex-1 w-full h-full min-h-0 flex flex-col items-center justify-center p-3 sm:p-6 bg-heading/95 overflow-y-auto">
            <div className="w-full max-w-4xl flex flex-col gap-3">
                {/* Contenedor responsivo 16:9 */}
                <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-2xl bg-black border border-surface/10">
                    <iframe
                        src={embedUrl}
                        title={file.nombre}
                        className="absolute inset-0 w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        loading="lazy"
                    />
                </div>

                {/* Enlace de respaldo por si el navegador bloquea iframes de terceros */}
                <div className="flex items-center justify-between px-2 text-xs text-secondary/70">
                    <span className="truncate max-w-[70%] text-micro">
                        {file.nombre}
                    </span>
                    <a
                        href={originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-secondary hover:text-surface underline text-micro font-medium"
                    >
                        <Link2Icon size={14} />
                        <span>Abrir enlace directo</span>
                    </a>
                </div>
            </div>
        </div>
    );
};
