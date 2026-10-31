import React, { useEffect, useState, useCallback, useRef } from 'react';
import { PdfCanvasViewer } from '@components/plantillas/pdf/PdfCanvasViewer';
import { AlertCircleIcon, DownloadIcon, RotateCwIcon } from '@components/icons/react/Icons';
import type { Archivo } from '@core/types/database.types';

interface PdfViewerAdapterProps {
    file: Archivo;
    url: string;
}

export const PdfViewerAdapter: React.FC<PdfViewerAdapterProps> = ({ file, url }) => {
    const [blob, setBlob] = useState<Blob | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const isMountedRef = useRef(true);

    const loadPdfBlob = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await fetch(url, {
                credentials: 'same-origin',
            });

            if (!response.ok) {
                throw new Error(`Error HTTP ${response.status}: no se pudo cargar el documento.`);
            }

            const data = await response.blob();
            if (isMountedRef.current) {
                setBlob(data);
            }
        } catch (err: any) {
            if (isMountedRef.current) {
                console.error('[PdfViewerAdapter] Error al cargar blob del PDF:', err);
                setError(err.message || 'No fue posible cargar el documento PDF.');
            }
        } finally {
            if (isMountedRef.current) {
                setLoading(false);
            }
        }
    }, [url]);

    useEffect(() => {
        isMountedRef.current = true;
        loadPdfBlob();

        return () => {
            isMountedRef.current = false;
        };
    }, [loadPdfBlob]);

    if (error) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-heading text-surface select-none">
                <div className="max-w-md w-full bg-surface/5 border border-surface/10 rounded-2xl p-6 sm:p-8 flex flex-col items-center gap-4">
                    <div className="p-3 bg-error/15 text-error rounded-xl">
                        <AlertCircleIcon size={28} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <h3 className="text-base font-semibold text-surface">
                            No se pudo previsualizar el PDF
                        </h3>
                        <p className="text-xs text-secondary/80">
                            {error} Puedes intentar recargarlo o descargarlo directamente a tu dispositivo.
                        </p>
                    </div>

                    <div className="flex items-center gap-3 w-full mt-2">
                        <button
                            type="button"
                            onClick={loadPdfBlob}
                            className="btn btn-secondary flex-1 min-h-[44px] px-4 py-2 flex items-center justify-center gap-2 text-xs font-semibold rounded-xl cursor-pointer"
                        >
                            <RotateCwIcon size={16} />
                            <span>Reintentar</span>
                        </button>

                        <a
                            href={`${url}?download=1`}
                            download={file.nombre}
                            className="btn btn-primary flex-1 min-h-[44px] px-4 py-2 flex items-center justify-center gap-2 text-xs font-semibold rounded-xl cursor-pointer"
                        >
                            <DownloadIcon size={16} />
                            <span>Descargar</span>
                        </a>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 w-full h-full min-h-0 relative">
            <PdfCanvasViewer blob={blob} loading={loading} />
        </div>
    );
};
