import React, { useState, useEffect } from 'react';
import { RotateCwIcon, CheckIcon, AlertCircleIcon, SearchIcon, SparklesIcon } from '@components/icons/react/Icons';
import { AdminIaService } from '@services/AdminIaService';
import { ConfirmDialog } from '@components/ui';
import { feedback } from '@core/utils/feedback';
import type { OpenRouterCatalogModel, ProbeEmbeddingResponse } from '@core/types/database.types';

interface EmbeddingSectionProps {
    catalog?: OpenRouterCatalogModel[];
    loadingCatalog?: boolean;
    currentModel: string;
    currentDbDimension: number;
    onModelChange: (model: string) => void;
    onDimensionMigrated: (newDim: number) => void;
}

export const EmbeddingSection: React.FC<EmbeddingSectionProps> = ({
    catalog: propCatalog,
    loadingCatalog: propLoadingCatalog,
    currentModel,
    currentDbDimension,
    onModelChange,
    onDimensionMigrated,
}) => {
    const [localCatalog, setLocalCatalog] = useState<OpenRouterCatalogModel[]>([]);
    const [localLoading, setLocalLoading] = useState(false);
    const [probing, setProbing] = useState(false);
    const [probeResult, setProbeResult] = useState<ProbeEmbeddingResponse | null>(null);
    const [migrating, setMigrating] = useState(false);
    const [pendingMigrationDim, setPendingMigrationDim] = useState<number | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterCategory, setFilterCategory] = useState<'all' | 'free'>('all');

    const isControlled = propCatalog !== undefined;
    const catalog = isControlled ? propCatalog : localCatalog;
    const loadingCatalog = isControlled ? Boolean(propLoadingCatalog) : localLoading;

    useEffect(() => {
        if (!isControlled) {
            loadLocalCatalog();
        }
    }, [isControlled]);

    const loadLocalCatalog = async () => {
        setLocalLoading(true);
        try {
            const res = await AdminIaService.getCatalog();
            setLocalCatalog(res.models || []);
        } catch (err) {
            console.error('Error al cargar catálogo en EmbeddingSection:', err);
        } finally {
            setLocalLoading(false);
        }
    };

    // Sondear automáticamente el modelo activo actual al cargar
    useEffect(() => {
        if (currentModel) {
            handleProbe(currentModel);
        }
    }, [currentModel, currentDbDimension]);

    const handleProbe = async (modelId: string) => {
        setProbing(true);
        try {
            const res = await AdminIaService.probeEmbedding(modelId);
            setProbeResult(res);
        } catch (err: any) {
            console.warn('Error al sondear modelo de embeddings:', err);
        } finally {
            setProbing(false);
        }
    };

    const handleSelectModel = (modelId: string) => {
        onModelChange(modelId);
        handleProbe(modelId);
    };

    const handleMigrateDimension = (targetDim: number) => {
        setPendingMigrationDim(targetDim);
    };

    const executeDimensionMigration = async () => {
        if (pendingMigrationDim === null) return;
        const targetDim = pendingMigrationDim;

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
            setPendingMigrationDim(null);
            feedback.success(`Éxito: ${res.message}`);
        } catch (err: any) {
            feedback.error(err.message || 'Error al adaptar la dimensión en la base de datos.');
        } finally {
            setMigrating(false);
        }
    };

    // Filtrar únicamente los modelos que son de embeddings
    const allEmbeddingModels = catalog.filter((m) => m.is_embedding);
    const freeEmbeddingModels = allEmbeddingModels.filter((m) => m.is_free);

    const filteredModels = allEmbeddingModels
        .filter((m) => (filterCategory === 'free' ? m.is_free : true))
        .filter((m) => {
            const q = searchTerm.trim().toLowerCase();
            if (!q) return true;
            return (
                m.name.toLowerCase().includes(q) ||
                m.id.toLowerCase().includes(q) ||
                m.description.toLowerCase().includes(q)
            );
        });

    return (
        <div className="bg-surface rounded-2xl border border-border p-6 shadow-sm flex flex-col gap-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-border/60 pb-4">
                <div>
                    <h3 className="text-lg font-bold text-heading flex items-center gap-2">
                        <SparklesIcon size={18} className="text-primary" />
                        Modelo de Embeddings (Ingestión Vectorial RAG)
                    </h3>
                    <p className="text-sm text-neutral mt-1">
                        Define el modelo matemático que convierte los fragmentos de texto en vectores. La base de datos PostgreSQL (`pgvector`) está configurada actualmente para{' '}
                        <strong className="text-heading font-mono">{currentDbDimension} dimensiones</strong>.
                    </p>
                </div>
            </div>

            {/* Barra de Filtros y Búsqueda */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                    <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral/40" />
                    <input
                        type="text"
                        id="search-embedding-models"
                        name="searchEmbedding"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        aria-label="Buscar modelos de embeddings"
                        placeholder="Buscar por nombre o ID de modelo (ej: text-embedding, lfm, bge)..."
                        className="w-full pl-9 pr-3 py-2 text-xs bg-background rounded-xl border border-border focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none transition"
                    />
                </div>

                <div className="flex items-center gap-1 bg-background p-1 rounded-xl border border-border text-xs font-semibold">
                    <button
                        type="button"
                        onClick={() => setFilterCategory('all')}
                        className={`px-3 py-1 rounded-lg transition ${filterCategory === 'all'
                                ? 'bg-primary text-white shadow-sm'
                                : 'text-neutral/70 hover:text-neutral'
                            }`}
                    >
                        Todos ({allEmbeddingModels.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setFilterCategory('free')}
                        className={`px-3 py-1 rounded-lg transition ${filterCategory === 'free'
                                ? 'bg-primary text-white shadow-sm'
                                : 'text-neutral/70 hover:text-neutral'
                            }`}
                    >
                        Solo Gratuitos ({freeEmbeddingModels.length})
                    </button>
                </div>
            </div>

            {/* Selector de Modelos de Embeddings Dinámico */}
            <div className="border border-border rounded-xl overflow-hidden divide-y divide-border/60 max-h-[380px] overflow-y-auto">
                {loadingCatalog ? (
                    <div className="p-8 text-center flex flex-col items-center gap-2">
                        <RotateCwIcon size={24} className="animate-spin text-primary" />
                        <span className="text-xs text-neutral/60">Cargando modelos de embeddings desde OpenRouter...</span>
                    </div>
                ) : filteredModels.length === 0 ? (
                    <div className="p-8 text-center text-xs text-neutral/60">
                        No se encontraron modelos de embeddings con los criterios seleccionados.
                    </div>
                ) : (
                    filteredModels.map((m) => {
                        const isSelected = currentModel === m.id;
                        return (
                            <div
                                key={m.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => handleSelectModel(m.id)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleSelectModel(m.id);
                                    }
                                }}
                                className={`p-4 flex items-center justify-between gap-3 cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${isSelected
                                        ? 'bg-primary/5 border-primary ring-1 ring-primary/40'
                                        : 'bg-surface hover:bg-tertiary/60'
                                    }`}
                            >
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h4 className="text-xs font-bold text-heading truncate">{m.name}</h4>
                                        <code className="text-badge font-mono px-1.5 py-0.5 rounded bg-tertiary text-body">
                                            {m.id}
                                        </code>
                                        {m.is_free ? (
                                            <span className="text-badge font-bold px-1.5 py-0.5 rounded bg-success-bg text-success border border-success-border">
                                                GRATIS
                                            </span>
                                        ) : (
                                            <span className="text-badge font-semibold px-1.5 py-0.5 rounded bg-tertiary text-body">
                                                De Pago
                                            </span>
                                        )}
                                        {isSelected && (
                                            <span className="text-badge font-bold px-2 py-0.5 rounded-full bg-primary text-white flex items-center gap-1 shadow-xs">
                                                <CheckIcon size={11} /> Seleccionado
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-micro text-neutral/70 mt-1 line-clamp-2">{m.description}</p>
                                    <div className="flex items-center gap-3 mt-1 text-badge text-neutral/50 font-mono">
                                        {m.context_length > 0 && (
                                            <span>Contexto: {(m.context_length / 1000).toFixed(0)}k tokens</span>
                                        )}
                                    </div>
                                </div>

                                <div className="shrink-0 flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleSelectModel(m.id);
                                        }}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${isSelected
                                                ? 'bg-primary text-white shadow-sm'
                                                : 'bg-tertiary text-neutral hover:bg-secondary/40'
                                            }`}
                                    >
                                        {isSelected ? 'Activo' : 'Seleccionar'}
                                    </button>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Resultado de la Sonda Dimensional y Control de Migración */}
            {probing && (
                <div className="p-4 rounded-xl bg-background border border-border flex items-center gap-2 text-xs text-neutral/70">
                    <RotateCwIcon size={14} className="animate-spin text-primary" />
                    <span>Comprobando compatibilidad dimensional del modelo seleccionado...</span>
                </div>
            )}

            {probeResult && !probing && (
                <div
                    className={`p-4 rounded-xl border flex flex-col gap-3 text-xs transition ${probeResult.is_compatible
                            ? 'bg-success-bg border-success-border text-heading'
                            : 'bg-warning-bg border-warning-border text-heading'
                        }`}
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-bold">
                            {probeResult.is_compatible ? (
                                <>
                                    <CheckIcon size={16} className="text-success" />
                                    <span>Modelo 100% Compatible con la Base de Datos</span>
                                </>
                            ) : (
                                <>
                                    <AlertCircleIcon size={16} className="text-warning" />
                                    <span>Incompatibilidad Dimensional Detectada</span>
                                </>
                            )}
                        </div>
                        <span className="text-micro text-neutral">
                            Fuente: {probeResult.source === 'live_probe' ? 'Sonda en vivo' : 'Catálogo conocido'}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-current/10">
                        <div>
                            <span className="text-neutral block">Dimensión del Modelo Seleccionado:</span>
                            <span className="font-bold text-sm tabular-nums font-mono">{probeResult.detected_dimension} dimensiones</span>
                        </div>
                        <div>
                            <span className="text-neutral block">Dimensión actual en PostgreSQL (`tabla_vector`):</span>
                            <span className="font-bold text-sm tabular-nums font-mono">{probeResult.current_db_dimension} dimensiones</span>
                        </div>
                    </div>

                    {!probeResult.is_compatible && (
                        <div className="mt-2 pt-2 border-t border-warning-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <p className="text-micro text-warning leading-relaxed">
                                Para usar <strong>{probeResult.model_id}</strong> sin errores de inserción vectorial en PostgreSQL, debes adaptar la columna a {probeResult.detected_dimension} dimensiones.
                            </p>
                            <button
                                type="button"
                                onClick={() => handleMigrateDimension(probeResult.detected_dimension)}
                                disabled={migrating}
                                className="shrink-0 px-3.5 py-2 rounded-lg bg-warning hover:opacity-90 text-white font-bold text-xs shadow-sm transition disabled:opacity-50"
                            >
                                {migrating ? 'Adaptando base de datos...' : `Adaptar a ${probeResult.detected_dimension} dimensiones`}
                            </button>
                        </div>
                    )}
                </div>
            )}
            <ConfirmDialog
                isOpen={pendingMigrationDim !== null}
                title="Confirmar migración dimensional"
                message={
                    pendingMigrationDim !== null
                        ? `¿Estás seguro de que deseas adaptar la base de datos a ${pendingMigrationDim} dimensiones? ATENCIÓN: Esto vaciará los vectores antiguos en 'tabla_vector' y marcará los archivos como 'No indexados' para requerir una nueva vectorización con el nuevo modelo.`
                        : ''
                }
                confirmText="Migrar dimensión"
                variant="danger"
                loading={migrating}
                onConfirm={executeDimensionMigration}
                onCancel={() => {
                    if (!migrating) setPendingMigrationDim(null);
                }}
            />
        </div>
    );
};
