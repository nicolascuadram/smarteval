import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Configurar worker de PDF.js local empaquetado por Vite
if (typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
}

interface PdfCanvasViewerProps {
    blob: Blob | null;
    loading?: boolean;
    onPagesCount?: (total: number) => void;
}

interface PdfPageItemProps {
    pdfDoc: any;
    pageNum: number;
    scale: number;
    onRendered?: () => void;
}

// Subcomponente aislado para cada página del documento
const PdfPageItem: React.FC<PdfPageItemProps> = ({ pdfDoc, pageNum, scale, onRendered }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const renderTaskRef = useRef<any>(null);
    const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
        width: 595,
        height: 842,
    });

    useEffect(() => {
        let isCancelled = false;

        const renderPage = async () => {
            if (!pdfDoc || !canvasRef.current) return;

            try {
                if (renderTaskRef.current) {
                    try {
                        renderTaskRef.current.cancel();
                    } catch {
                        // Tarea cancelada
                    }
                }

                const page = await pdfDoc.getPage(pageNum);
                if (isCancelled) return;

                const baseViewport = page.getViewport({ scale: 1.0 });
                const cssWidth = Math.round(baseViewport.width * scale);
                const cssHeight = Math.round(baseViewport.height * scale);
                setDimensions({ width: cssWidth, height: cssHeight });

                const pixelRatio = Math.max(window.devicePixelRatio || 1, 1.5);
                const viewport = page.getViewport({ scale: scale * pixelRatio });

                const canvas = canvasRef.current;
                if (!canvas) return;

                canvas.width = viewport.width;
                canvas.height = viewport.height;
                canvas.style.width = `${cssWidth}px`;
                canvas.style.height = `${cssHeight}px`;

                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';

                const renderContext = {
                    canvasContext: ctx,
                    viewport: viewport,
                };

                const task = page.render(renderContext);
                renderTaskRef.current = task;
                await task.promise;

                if (!isCancelled && onRendered) {
                    onRendered();
                }
            } catch (err: any) {
                if (err?.name !== 'RenderingCancelledException') {
                    console.error(`Error al renderizar página ${pageNum}:`, err);
                }
            }
        };

        renderPage();

        return () => {
            isCancelled = true;
            if (renderTaskRef.current) {
                try {
                    renderTaskRef.current.cancel();
                } catch {
                    // Limpieza
                }
            }
        };
    }, [pdfDoc, pageNum, scale]);

    return (
        <div
            id={`pdf-page-${pageNum}`}
            className="pdf-page-wrapper flex flex-col items-center"
            style={{ minWidth: dimensions.width, minHeight: dimensions.height }}
        >
            {/* Hoja A4 con sombra y borde sutil */}
            <div
                className="bg-surface rounded-xs shadow-2xl border border-surface/20 overflow-hidden"
                style={{ width: dimensions.width, height: dimensions.height }}
            >
                <canvas ref={canvasRef} className="block" />
            </div>

            {/* Número de hoja */}
            <span className="text-badge text-secondary/70 font-mono mt-2 select-none">
                Hoja {pageNum}
            </span>
        </div>
    );
};

export const PdfCanvasViewer: React.FC<PdfCanvasViewerProps> = ({
    blob,
    loading = false,
    onPagesCount,
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [pdfDoc, setPdfDoc] = useState<any>(null);
    const [numPages, setNumPages] = useState<number>(0);
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [zoom, setZoom] = useState<number>(1.0);
    const [autoFitWidth, setAutoFitWidth] = useState<boolean>(true);
    const [containerWidth, setContainerWidth] = useState<number>(0);
    const [scale, setScale] = useState<number>(1.0);

    // Guardar posición de scroll para no perderla jamás entre actualizaciones
    const savedScrollTopRef = useRef<number>(0);

    // Medir ancho del contenedor
    useEffect(() => {
        const updateWidth = () => {
            if (containerRef.current) {
                setContainerWidth(containerRef.current.clientWidth);
            }
        };

        updateWidth();
        window.addEventListener('resize', updateWidth);
        return () => window.removeEventListener('resize', updateWidth);
    }, []);

    // Calcular escala según ancho disponible o zoom personalizado
    useEffect(() => {
        if (autoFitWidth && containerRef.current) {
            const availableWidth = containerRef.current.clientWidth - 56; // Margen lateral
            const newScale = Math.min(Math.max(availableWidth / 595, 0.4), 2.2);
            setScale(Number(newScale.toFixed(2)));
        } else {
            setScale(zoom);
        }
    }, [autoFitWidth, zoom, containerWidth]);

    // Monitorear el scroll del usuario para actualizar página actual y recordar posición
    const handleScroll = useCallback(() => {
        const el = containerRef.current;
        if (!el) return;

        savedScrollTopRef.current = el.scrollTop;

        const pageElements = el.querySelectorAll<HTMLElement>('.pdf-page-wrapper');
        const containerTop = el.scrollTop + 40;

        let visiblePage = 1;
        pageElements.forEach((pageEl, idx) => {
            const pageTop = pageEl.offsetTop - el.offsetTop;
            if (containerTop >= pageTop - 50) {
                visiblePage = idx + 1;
            }
        });

        setCurrentPage(visiblePage);
    }, []);

    // Cargar nuevo documento PDF en memoria
    useEffect(() => {
        if (!blob) return;

        let isCancelled = false;

        const loadPdfDocument = async () => {
            try {
                // Guardar la posición de scroll antes de cargar
                if (containerRef.current) {
                    savedScrollTopRef.current = containerRef.current.scrollTop;
                }

                const arrayBuffer = await blob.arrayBuffer();
                const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

                if (isCancelled) return;

                setPdfDoc(doc);
                setNumPages(doc.numPages);
                if (onPagesCount) onPagesCount(doc.numPages);
            } catch (error) {
                console.error('Error al cargar documento PDF en visor:', error);
            }
        };

        loadPdfDocument();

        return () => {
            isCancelled = true;
        };
    }, [blob, onPagesCount]);

    // Restaurar posición de scroll tras renderizar páginas
    const handlePageRendered = useCallback(() => {
        if (containerRef.current && savedScrollTopRef.current > 0) {
            containerRef.current.scrollTop = savedScrollTopRef.current;
        }
    }, []);

    // Navegación suave a una página
    const scrollToPage = (pageNum: number) => {
        const el = containerRef.current;
        if (!el) return;

        const targetPageEl = el.querySelector<HTMLElement>(`#pdf-page-${pageNum}`);
        if (targetPageEl) {
            const pageTop = targetPageEl.offsetTop - el.offsetTop - 16;
            el.scrollTo({ top: pageTop, behavior: 'smooth' });
        }
    };

    // Navegar al final del documento (ideal al añadir bloques)
    const scrollToBottom = () => {
        const el = containerRef.current;
        if (!el) return;
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    };

    return (
        <div className="flex flex-col h-full bg-heading overflow-hidden select-none">
            {/* Barra de Controles Superior */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-heading border-b border-surface/10 text-xs text-secondary">
                {/* Navegación de páginas */}
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => scrollToPage(Math.max(currentPage - 1, 1))}
                        disabled={currentPage <= 1}
                        title="Página anterior"
                        className="p-1 rounded hover:bg-surface/10 disabled:opacity-40 disabled:hover:bg-transparent text-secondary cursor-pointer disabled:cursor-not-allowed"
                    >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                        </svg>
                    </button>

                    <span className="font-medium text-surface px-1">
                        Pág. {currentPage} {numPages > 0 ? `de ${numPages}` : ''}
                    </span>

                    <button
                        type="button"
                        onClick={() => scrollToPage(Math.min(currentPage + 1, numPages))}
                        disabled={currentPage >= numPages}
                        title="Página siguiente"
                        className="p-1 rounded hover:bg-surface/10 disabled:opacity-40 disabled:hover:bg-transparent text-secondary cursor-pointer disabled:cursor-not-allowed"
                    >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>

                    {numPages > 1 && (
                        <button
                            type="button"
                            onClick={scrollToBottom}
                            title="Ir a la última página"
                            className="ml-1 px-1.5 py-0.5 text-badge font-medium bg-surface/10 hover:bg-surface/20 text-secondary rounded cursor-pointer transition-colors"
                        >
                            Ir al final ↓
                        </button>
                    )}
                </div>

                {/* Estado de carga sutil */}
                <div className="flex items-center gap-1.5">
                    {loading && (
                        <span className="flex items-center gap-1.5 text-micro text-secondary font-medium animate-pulse">
                            <span className="w-1.5 h-1.5 bg-secondary rounded-full animate-ping" />
                            Actualizando...
                        </span>
                    )}
                </div>

                {/* Controles de Zoom */}
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => {
                            setAutoFitWidth(false);
                            setZoom((prev) => Math.max(Number((prev - 0.15).toFixed(2)), 0.5));
                        }}
                        title="Reducir zoom"
                        className="p-1 rounded hover:bg-surface/10 text-secondary cursor-pointer"
                    >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                        </svg>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setAutoFitWidth(true);
                            setZoom(1.0);
                        }}
                        title="Ajustar al ancho disponible"
                        className={`px-2 py-0.5 rounded text-micro font-medium cursor-pointer transition-colors ${autoFitWidth
                                ? 'bg-primary text-surface border border-primary'
                                : 'bg-surface/10 hover:bg-surface/20 text-secondary'
                            }`}
                    >
                        {autoFitWidth ? 'Ajustado' : `${Math.round(zoom * 100)}%`}
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setAutoFitWidth(false);
                            setZoom((prev) => Math.min(Number((prev + 0.15).toFixed(2)), 2.0));
                        }}
                        title="Aumentar zoom"
                        className="p-1 rounded hover:bg-surface/10 text-secondary cursor-pointer"
                    >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Contenedor con Scroll Continuo y Estable */}
            <div
                ref={containerRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto p-4 flex flex-col items-center gap-6 bg-heading/95 scroll-smooth"
            >
                {!pdfDoc ? (
                    <div className="w-full h-full min-h-[300px] flex flex-col items-center justify-center text-secondary/80 gap-2">
                        <div className="w-6 h-6 border-2 border-secondary/30 border-t-secondary rounded-full animate-spin" />
                        <p className="text-xs">Generando vista previa del documento...</p>
                    </div>
                ) : (
                    Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
                        <PdfPageItem
                            key={pageNum}
                            pdfDoc={pdfDoc}
                            pageNum={pageNum}
                            scale={scale}
                            onRendered={handlePageRendered}
                        />
                    ))
                )}
            </div>
        </div>
    );
};
