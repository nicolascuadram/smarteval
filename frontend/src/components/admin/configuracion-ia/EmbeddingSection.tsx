import React, { useState } from 'react';
import { RotateCwIcon, CheckIcon, AlertCircleIcon } from '../../icons/react/Icons';
import { AdminIaService } from '../../../services/AdminIaService';
import type { ProbeEmbeddingResponse } from '../../../types/database.types';

interface EmbeddingSectionProps {
    currentModel: string;
    currentDbDimension: number;
    onModelChange: (model: string) => void;
    onDimensionMigrated: (newDim: number) => void;
}

export const EmbeddingSection: React.FC<EmbeddingSectionProps> = ({
    currentModel,
    currentDbDimension,
    onModelChange,
    onDimensionMigrated,
}) => {
    const [probing, setProbing] = useState(false);
    const [probeResult, setProbeResult] = useState<ProbeEmbeddingResponse | null>(null);
    const [migrating, setMigrating] = useState(false);

    const PRESET_EMBEDDINGS = [
        {
            id: 'openai/text-embedding-3-small',
            name: 'OpenAI Text Embedding 3 Small (1.536 dims)',
            dims: 1536,
            isFree: false,
            desc: 'Estándar oficial de producción en SmartEval.',
        },
        {
            id: 'liquid/lfm-2.5-embedding-350m:free',
            name: 'Liquid AI LFM 2.5 Embedding 350M (1.024 dims)',
            dims: 1024,
            isFree: true,
            desc: 'Modelo gratuito ideal para pruebas de desarrollo.',
        },
        {
            id: 'nvidia/nemotron-3-embed-1b:free',
            name: 'NVIDIA Nemotron 3 Embed 1B (2.048 dims)',
            dims: 2048,
            isFree: true,
            desc: 'Modelo de alta escala (requiere adaptación a 2048 dims).',
        },
    ];

    const handleProbe = async () => {
        setProbing(true);
        setProbeResult(null);
        try {
            const res = await AdminIaService.probeEmbedding(currentModel);
            setProbeResult(res);
        } catch (err: any) {
            alert(err.message || 'Error al sondear el modelo de embeddings.');
        } finally {
            setProbing(false);
        }
    };

    const handleMigrateDimension = async (targetDim: number) => {
        const confirmMsg =
            `¿Estás seguro de que deseas adaptar la base de datos a ${targetDim} dimensiones?\n\n` +
            `ATENCIÓN: Esto vaciará los vectores antiguos en 'tabla_vector' y marcará los archivos como 'No indexados' para requerir una nueva vectorización con el nuevo modelo.`;
        if (!window.confirm(confirmMsg)) return;

        setMigrating(true);
        try {
            const res = await AdminIaService.migrateDimension(targetDim);
            onDimensionMigrated(targetDim);
            if (probeResult) {
                setProbeResult({
                    ...probeResult,
                    current_db_dimension: targetDim,
                    is_compatible: true,
                });
            }
            alert(`Éxito: ${res.message}`);
        } catch (err: any) {
            alert(err.message || 'Error al adaptar la dimensión en la base de datos.');
        } finally {
            setMigrating(false);
        }
    };

    const isCurrentPreset = PRESET_EMBEDDINGS.some((p) => p.id === currentModel);

    return (
        <div className="bg-surface rounded-2xl border border-border p-6 shadow-sm flex flex-col gap-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-border/60 pb-4">
                <div>
                    <h3 className="text-lg font-bold text-headline flex items-center gap-2">
                        Modelo de Embeddings (Ingestión Vectorial RAG)
                    </h3>
                    <p className="text-xs text-neutral/70 mt-1">
                        Define el modelo matemático que convierte los fragmentos de texto en vectores. La base de datos PostgreSQL (`pgvector`) está configurada actualmente para{' '}
                        <strong className="text-headline">{currentDbDimension} dimensiones</strong>.
                    </p>
                </div>
            </div>

            {/* Selector de Presets Rápidos */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {PRESET_EMBEDDINGS.map((preset) => {
                    const isSelected = currentModel === preset.id;
                    return (
                        <div
                            key={preset.id}
                            onClick={() => onModelChange(preset.id)}
                            className={`p-4 rounded-xl border cursor-pointer transition flex flex-col justify-between gap-2 ${
                                isSelected
                                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                    : 'border-border bg-background/50 hover:bg-background hover:border-border/80'
                            }`}
                        >
                            <div>
                                <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold text-headline">{preset.name}</span>
                                    {preset.isFree && (
                                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                            GRATIS
                                        </span>
                                    )}
                                </div>
                                <p className="text-[11px] text-neutral/60 mt-1">{preset.desc}</p>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-border/40 text-[11px]">
                                <span className="font-mono text-neutral/70">{preset.dims} dims</span>
                                {preset.dims === currentDbDimension ? (
                                    <span className="text-emerald-600 font-semibold flex items-center gap-1">
                                        <CheckIcon size={12} /> BD Compatible
                                    </span>
                                ) : (
                                    <span className="text-amber-600 font-semibold">Requiere ajuste</span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Input Personalizado y Botón de Sonda */}
            <div className="flex flex-col gap-2 pt-2">
                <label className="text-xs font-semibold text-headline">ID del Modelo de Embeddings en OpenRouter:</label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                        type="text"
                        id="embedding-model"
                        name="embeddingModel"
                        value={currentModel}
                        onChange={(e) => onModelChange(e.target.value)}
                        placeholder="ej: openai/text-embedding-3-small"
                        className="flex-1 px-3 py-2 text-xs bg-background rounded-xl border border-border focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none font-mono"
                    />
                    <button
                        type="button"
                        onClick={handleProbe}
                        disabled={probing || !currentModel}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold transition disabled:opacity-50"
                    >
                        {probing ? (
                            <>
                                <RotateCwIcon size={14} className="animate-spin" /> Sondeando...
                            </>
                        ) : (
                            'Comprobar Dimensión en Vivo'
                        )}
                    </button>
                </div>
            </div>

            {/* Resultado de la Sonda Dimensional */}
            {probeResult && (
                <div
                    className={`p-4 rounded-xl border flex flex-col gap-3 text-xs transition ${
                        probeResult.is_compatible
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                            : 'bg-amber-50/70 border-amber-200 text-amber-900'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-bold">
                            {probeResult.is_compatible ? (
                                <>
                                    <CheckIcon size={16} className="text-emerald-600" />
                                    <span>Modelo 100% Compatible con la Base de Datos</span>
                                </>
                            ) : (
                                <>
                                    <AlertCircleIcon size={16} className="text-amber-600" />
                                    <span>Incompatibilidad Dimensional Detectada</span>
                                </>
                            )}
                        </div>
                        <span className="text-[11px] text-neutral/60">
                            Fuente: {probeResult.source === 'live_probe' ? 'Sonda en vivo' : 'Catálogo conocido'}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-current/10">
                        <div>
                            <span className="text-neutral/70 block">Dimensión del Modelo:</span>
                            <span className="font-bold text-sm">{probeResult.detected_dimension} dimensiones</span>
                        </div>
                        <div>
                            <span className="text-neutral/70 block">Dimensión en PostgreSQL (`tabla_vector`):</span>
                            <span className="font-bold text-sm">{probeResult.current_db_dimension} dimensiones</span>
                        </div>
                    </div>

                    {!probeResult.is_compatible && (
                        <div className="mt-2 pt-2 border-t border-amber-300/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <p className="text-[11px] text-amber-900 leading-relaxed">
                                Para usar <strong>{probeResult.model_id}</strong> (gratuito) sin errores en PostgreSQL, debes adaptar la columna vectorial a {probeResult.detected_dimension} dimensiones.
                            </p>
                            <button
                                type="button"
                                onClick={() => handleMigrateDimension(probeResult.detected_dimension)}
                                disabled={migrating}
                                className="shrink-0 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-sm transition disabled:opacity-50"
                            >
                                {migrating ? 'Adaptando base de datos...' : `Adaptar a ${probeResult.detected_dimension} dimensiones`}
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
