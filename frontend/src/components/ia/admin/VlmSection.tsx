import React from 'react';

interface VlmSectionProps {
    currentVlmModel: string;
    onVlmModelChange: (model: string) => void;
}

export const VlmSection: React.FC<VlmSectionProps> = ({
    currentVlmModel,
    onVlmModelChange,
}) => {
    const PRESETS = [
        {
            id: 'google/gemini-2.5-flash',
            name: 'Google Gemini 2.5 Flash',
            isFree: false,
            desc: 'Precisión sobresaliente para fórmulas LaTeX, circuitos y diagramas complejos.',
        },
        {
            id: 'ling-3.0-flash-vl:free',
            name: 'Ling 3.0 Flash VL (Free)',
            isFree: true,
            desc: 'Modelo de visión ligero y gratuito para transcripción de gráficos escolares.',
        },
    ];

    return (
        <div className="bg-surface rounded-2xl border border-border p-6 shadow-sm flex flex-col gap-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-border/60 pb-4">
                <div>
                    <h3 className="text-lg font-bold text-headline">
                        Modelo de Visión Computacional (VLM para Diagramas e Imágenes)
                    </h3>
                    <p className="text-xs text-neutral/70 mt-1">
                        Utilizado para inspeccionar imágenes pedagógicas (gráficos, esquemas, circuitos) y transcribir su significado a texto Markdown enriquecido para el RAG.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PRESETS.map((preset) => {
                    const isSelected = currentVlmModel === preset.id;
                    return (
                        <div
                            key={preset.id}
                            onClick={() => onVlmModelChange(preset.id)}
                            className={`p-4 rounded-xl border cursor-pointer transition flex flex-col justify-between gap-2 ${
                                isSelected
                                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                    : 'border-border bg-background/50 hover:bg-background hover:border-border/80'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-bold text-headline">{preset.name}</span>
                                {preset.isFree ? (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                        GRATIS
                                    </span>
                                ) : (
                                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-700">
                                        De Pago
                                    </span>
                                )}
                            </div>
                            <p className="text-[11px] text-neutral/60">{preset.desc}</p>
                        </div>
                    );
                })}
            </div>

            <div className="flex flex-col gap-2 pt-1">
                <label htmlFor="vlm-model" className="text-xs font-semibold text-headline">ID del Modelo VLM en OpenRouter:</label>
                <input
                    type="text"
                    id="vlm-model"
                    name="vlmModel"
                    value={currentVlmModel}
                    onChange={(e) => onVlmModelChange(e.target.value)}
                    placeholder="ej: google/gemini-2.5-flash"
                    className="w-full px-3 py-2 text-xs bg-background rounded-xl border border-border focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none font-mono"
                />
            </div>
        </div>
    );
};
