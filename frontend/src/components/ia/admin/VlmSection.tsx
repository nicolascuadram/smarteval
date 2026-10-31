import React, { useState, useEffect } from 'react';
import { RotateCwIcon, CheckIcon, SearchIcon, SparklesIcon } from '@components/icons/react/Icons';
import { AdminIaService } from '@services/AdminIaService';
import type { OpenRouterCatalogModel } from '@core/types/database.types';

interface VlmSectionProps {
    catalog?: OpenRouterCatalogModel[];
    loadingCatalog?: boolean;
    currentVlmModel: string;
    onVlmModelChange: (model: string) => void;
}

export const VlmSection: React.FC<VlmSectionProps> = ({
    catalog: propCatalog,
    loadingCatalog: propLoadingCatalog,
    currentVlmModel,
    onVlmModelChange,
}) => {
    const [localCatalog, setLocalCatalog] = useState<OpenRouterCatalogModel[]>([]);
    const [localLoading, setLocalLoading] = useState(false);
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
            console.error('Error al cargar catálogo en VlmSection:', err);
        } finally {
            setLocalLoading(false);
        }
    };

    // Filtrar modelos de visión multimodal
    const allVisionModels = catalog.filter((m) => m.is_vision || m.is_multimodal);
    const freeVisionModels = allVisionModels.filter((m) => m.is_free);

    const filteredModels = allVisionModels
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
                        Modelo de Visión Computacional (VLM para Diagramas e Imágenes)
                    </h3>
                    <p className="text-xs text-neutral/70 mt-1">
                        Utilizado para inspeccionar imágenes pedagógicas (gráficos, esquemas, circuitos) y transcribir su significado a texto Markdown enriquecido para el RAG.
                    </p>
                </div>
            </div>

            {/* Barra de Búsqueda y Filtros */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                    <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral/40" />
                    <input
                        type="text"
                        id="search-vlm-models"
                        name="searchVlm"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        aria-label="Buscar modelos de visión multimodal"
                        placeholder="Buscar por nombre o ID (ej: gemini, claude, ling, qwen-vl)..."
                        className="w-full pl-9 pr-3 py-2 text-xs bg-background rounded-xl border border-border focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none transition"
                    />
                </div>

                <div className="flex items-center gap-1 bg-background p-1 rounded-xl border border-border text-xs font-semibold">
                    <button
                        type="button"
                        onClick={() => setFilterCategory('all')}
                        className={`px-3 py-1 rounded-lg transition ${
                            filterCategory === 'all'
                                ? 'bg-primary text-white shadow-sm'
                                : 'text-neutral/70 hover:text-neutral'
                        }`}
                    >
                        Todos ({allVisionModels.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setFilterCategory('free')}
                        className={`px-3 py-1 rounded-lg transition ${
                            filterCategory === 'free'
                                ? 'bg-primary text-white shadow-sm'
                                : 'text-neutral/70 hover:text-neutral'
                        }`}
                    >
                        Solo Gratuitos ({freeVisionModels.length})
                    </button>
                </div>
            </div>

            {/* Listado de Modelos VLM */}
            <div className="border border-border rounded-xl overflow-hidden divide-y divide-border/60 max-h-[380px] overflow-y-auto">
                {loadingCatalog ? (
                    <div className="p-8 text-center flex flex-col items-center gap-2">
                        <RotateCwIcon size={24} className="animate-spin text-primary" />
                        <span className="text-xs text-neutral/60">Cargando modelos de visión desde OpenRouter...</span>
                    </div>
                ) : filteredModels.length === 0 ? (
                    <div className="p-8 text-center text-xs text-neutral/60">
                        No se encontraron modelos de visión con los criterios seleccionados.
                    </div>
                ) : (
                    filteredModels.map((m) => {
                        const isSelected = currentVlmModel === m.id;
                        return (
                            <div
                                key={m.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => onVlmModelChange(m.id)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        onVlmModelChange(m.id);
                                    }
                                }}
                                className={`p-4 flex items-center justify-between gap-3 cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                                    isSelected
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
                                            onVlmModelChange(m.id);
                                        }}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                                            isSelected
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
        </div>
    );
};
