import React from 'react';

export const PdfViewerSkeleton: React.FC = () => {
    return (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-900 select-none">
            <div className="flex flex-col items-center gap-6 max-w-sm w-full animate-pulse">
                {/* Simulación de página PDF en formato A4 */}
                <div className="w-full aspect-[1/1.414] max-w-[280px] sm:max-w-[340px] bg-slate-800/70 border border-slate-700/60 rounded-xl shadow-2xl p-6 flex flex-col justify-between">
                    {/* Cabecera simulada */}
                    <div className="space-y-3">
                        <div className="h-4 bg-slate-700/80 rounded-md w-3/4 mx-auto" />
                        <div className="h-2.5 bg-slate-700/60 rounded-md w-1/2 mx-auto" />
                        <div className="h-2 bg-slate-700/40 rounded-md w-2/3 mx-auto" />
                    </div>

                    {/* Contenido simulado */}
                    <div className="space-y-3 py-6">
                        <div className="h-2.5 bg-slate-700/60 rounded-md w-full" />
                        <div className="h-2.5 bg-slate-700/60 rounded-md w-5/6" />
                        <div className="h-2.5 bg-slate-700/50 rounded-md w-4/5" />
                        <div className="h-2.5 bg-slate-700/40 rounded-md w-full" />
                    </div>

                    {/* Pie simulado */}
                    <div className="flex justify-between items-center pt-4 border-t border-slate-700/50">
                        <div className="h-2 bg-slate-700/50 rounded-md w-1/4" />
                        <div className="h-2 bg-slate-700/50 rounded-md w-1/6" />
                    </div>
                </div>

                {/* Indicador de estado */}
                <div className="flex items-center gap-3 text-slate-400">
                    <div className="w-4 h-4 border-2 border-primary/40 border-t-primary rounded-full animate-spin shrink-0" />
                    <span className="text-xs font-medium tracking-wide">
                        Cargando motor de visualización PDF...
                    </span>
                </div>
            </div>
        </div>
    );
};
