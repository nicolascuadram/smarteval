import React from 'react';

export const PdfViewerSkeleton: React.FC = () => {
    return (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-heading select-none">
            <div className="flex flex-col items-center gap-6 max-w-sm w-full animate-pulse">
                {/* Simulación de página PDF en formato A4 */}
                <div className="w-full aspect-[1/1.414] max-w-70 sm:max-w-85 bg-surface/10 border border-surface/15 rounded-xl shadow-2xl p-6 flex flex-col justify-between">
                    {/* Cabecera simulada */}
                    <div className="space-y-3">
                        <div className="h-4 bg-surface/20 rounded-md w-3/4 mx-auto" />
                        <div className="h-2.5 bg-surface/15 rounded-md w-1/2 mx-auto" />
                        <div className="h-2 bg-surface/10 rounded-md w-2/3 mx-auto" />
                    </div>

                    {/* Contenido simulado */}
                    <div className="space-y-3 py-6">
                        <div className="h-2.5 bg-surface/15 rounded-md w-full" />
                        <div className="h-2.5 bg-surface/15 rounded-md w-5/6" />
                        <div className="h-2.5 bg-surface/12 rounded-md w-4/5" />
                        <div className="h-2.5 bg-surface/10 rounded-md w-full" />
                    </div>

                    {/* Pie simulado */}
                    <div className="flex justify-between items-center pt-4 border-t border-surface/15">
                        <div className="h-2 bg-surface/12 rounded-md w-1/4" />
                        <div className="h-2 bg-surface/12 rounded-md w-1/6" />
                    </div>
                </div>

                {/* Indicador de estado */}
                <div className="flex items-center gap-3 text-secondary/80">
                    <div className="w-4 h-4 border-2 border-secondary/40 border-t-secondary rounded-full animate-spin shrink-0" />
                    <span className="text-xs font-medium tracking-wide">
                        Cargando motor de visualización PDF...
                    </span>
                </div>
            </div>
        </div>
    );
};
