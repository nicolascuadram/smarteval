import React, { useState, useEffect } from 'react';
import { SearchIcon, StarIcon, RotateCwIcon, SparklesIcon, CheckIcon, AlertCircleIcon } from '@components/icons/react/Icons';
import { AdminIaService } from '@services/AdminIaService';
import type { ModeloLlmInfo, OpenRouterCatalogModel } from '@core/types/database.types';

interface LlmCatalogSectionProps {
    catalog?: OpenRouterCatalogModel[];
    loadingCatalog?: boolean;
    onRefreshCatalog?: () => void;
    availableModels: ModeloLlmInfo[];
    defaultModel: string;
    onAvailableModelsChange: (models: ModeloLlmInfo[]) => void;
    onDefaultModelChange: (modelId: string) => void;
}

interface DisplayModel {
    id: string;
    name: string;
    description: string;
    context_length: number;
    is_free: boolean;
    is_vision: boolean;
    is_multimodal: boolean;
    isEnabled: boolean;
    isDefault: boolean;
    isGhost: boolean;
}

export const LlmCatalogSection: React.FC<LlmCatalogSectionProps> = ({
    catalog: propCatalog,
    loadingCatalog: propLoadingCatalog,
    onRefreshCatalog,
    availableModels,
    defaultModel,
    onAvailableModelsChange,
    onDefaultModelChange,
}) => {
    const [localCatalog, setLocalCatalog] = useState<OpenRouterCatalogModel[]>([]);
    const [localLoading, setLocalLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterCategory, setFilterCategory] = useState<'all' | 'free' | 'enabled'>('enabled');

    const isControlled = propCatalog !== undefined;
    const catalog = isControlled ? propCatalog : localCatalog;
    const loadingCatalog = isControlled ? Boolean(propLoadingCatalog) : localLoading;

    useEffect(() => {
        if (!isControlled) {
            loadCatalog(false);
        }
    }, [isControlled]);

    const loadCatalog = async (forceRefresh = false) => {
        if (onRefreshCatalog) {
            onRefreshCatalog();
            return;
        }
        setLocalLoading(true);
        try {
            const res = await AdminIaService.getCatalog(forceRefresh);
            setLocalCatalog(res.models || []);
        } catch (err) {
            console.error('Error al cargar catálogo de OpenRouter:', err);
        } finally {
            setLocalLoading(false);
        }
    };

    // Toggle para habilitar/deshabilitar modelo para docentes
    const handleToggleModel = (model: { id: string; name: string; is_free?: boolean; description?: string }) => {
        const isCurrentlyEnabled = availableModels.some((m) => m.id === model.id);
        let updated: ModeloLlmInfo[];

        if (isCurrentlyEnabled) {
            if (availableModels.length <= 1) {
                alert('Debe existir al menos un modelo habilitado para los docentes.');
                return;
            }
            if (model.id === defaultModel) {
                alert('No puedes deshabilitar el modelo marcado por defecto. Selecciona otro como predeterminado primero.');
                return;
            }
            updated = availableModels.filter((m) => m.id !== model.id);
        } else {
            const newModel: ModeloLlmInfo = {
                id: model.id,
                nombre: model.name || model.id,
                es_defecto: false,
                es_gratuito: model.is_free ?? true,
                descripcion: model.description || 'Modelo generativo habilitado por el administrador.',
            };
            updated = [...availableModels, newModel];
        }

        onAvailableModelsChange(updated);
    };

    // Construir modelos para visualización según la pestaña activa
    const displayModels: DisplayModel[] = React.useMemo(() => {
        const query = searchTerm.trim().toLowerCase();

        if (filterCategory === 'enabled') {
            // Fuente de verdad: availableModels
            return availableModels
                .map((a) => {
                    const matchedCatalog = catalog.find((c) => c.id === a.id);
                    const isDefault = defaultModel === a.id;
                    const isGhost = catalog.length > 0 && !loadingCatalog && !matchedCatalog;

                    return {
                        id: a.id,
                        name: matchedCatalog?.name || a.nombre || a.id,
                        description: matchedCatalog?.description || a.descripcion || 'Configurado en el sistema.',
                        context_length: matchedCatalog?.context_length || 0,
                        is_free: matchedCatalog?.is_free ?? a.es_gratuito ?? false,
                        is_vision: Boolean(matchedCatalog?.is_vision),
                        is_multimodal: Boolean(matchedCatalog?.is_multimodal),
                        isEnabled: true,
                        isDefault,
                        isGhost,
                    };
                })
                .filter((m) => {
                    if (!query) return true;
                    return (
                        m.name.toLowerCase().includes(query) ||
                        m.id.toLowerCase().includes(query) ||
                        m.description.toLowerCase().includes(query)
                    );
                });
        }

        // Para 'free' y 'all': explorar desde el catálogo de OpenRouter (excluyendo embeddings puros)
        return catalog
            .filter((c) => !c.is_embedding)
            .filter((c) => (filterCategory === 'free' ? c.is_free : true))
            .filter((c) => {
                if (!query) return true;
                return (
                    c.name.toLowerCase().includes(query) ||
                    c.id.toLowerCase().includes(query) ||
                    c.description.toLowerCase().includes(query)
                );
            })
            .map((c) => {
                const isEnabled = availableModels.some((a) => a.id === c.id);
                const isDefault = defaultModel === c.id;
                return {
                    id: c.id,
                    name: c.name,
                    description: c.description,
                    context_length: c.context_length,
                    is_free: c.is_free,
                    is_vision: Boolean(c.is_vision),
                    is_multimodal: Boolean(c.is_multimodal),
                    isEnabled,
                    isDefault,
                    isGhost: false,
                };
            });
    }, [catalog, availableModels, defaultModel, filterCategory, searchTerm, loadingCatalog]);

    return (
        <div className="bg-surface rounded-2xl border border-border p-6 shadow-sm flex flex-col gap-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-border/60 pb-4">
                <div>
                    <h3 className="text-lg font-bold text-heading flex items-center gap-2">
                        <SparklesIcon size={18} className="text-primary" />
                        Modelos Generativos para Docentes (LLMs)
                    </h3>
                    <p className="text-xs text-neutral/70 mt-1">
                        Selecciona qué modelos podrán utilizar los docentes para la creación inteligente de evaluaciones e instrumentos, y establece el modelo recomendado por defecto.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => (onRefreshCatalog ? onRefreshCatalog() : loadCatalog(true))}
                    disabled={loadingCatalog}
                    className="self-start md:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-neutral/80 hover:bg-tertiary transition disabled:opacity-50"
                    title="Consultar disponibilidad en tiempo real con la API Key activa"
                >
                    <RotateCwIcon size={13} className={loadingCatalog ? 'animate-spin' : ''} />
                    Actualizar Catálogo
                </button>
            </div>

            {/* Barra de Filtros y Búsqueda */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                    <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral/40" />
                    <input
                        type="text"
                        id="search-llm-models"
                        name="search"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        aria-label="Buscar modelos generativos de IA"
                        placeholder="Buscar por nombre o ID de modelo (ej: gemma, deepseek, qwen)..."
                        className="w-full pl-9 pr-3 py-2 text-xs bg-background rounded-xl border border-border focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none transition"
                    />
                </div>

                <div className="flex items-center gap-1 bg-background p-1 rounded-xl border border-border text-xs font-semibold">
                    <button
                        type="button"
                        onClick={() => setFilterCategory('enabled')}
                        className={`px-3 py-1 rounded-lg transition ${
                            filterCategory === 'enabled'
                                ? 'bg-primary text-white shadow-sm'
                                : 'text-neutral/70 hover:text-neutral'
                        }`}
                    >
                        Habilitados ({availableModels.length})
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
                        Solo Gratuitos
                    </button>
                    <button
                        type="button"
                        onClick={() => setFilterCategory('all')}
                        className={`px-3 py-1 rounded-lg transition ${
                            filterCategory === 'all'
                                ? 'bg-primary text-white shadow-sm'
                                : 'text-neutral/70 hover:text-neutral'
                        }`}
                    >
                        Catálogo Completo
                    </button>
                </div>
            </div>

            {/* Lista de Modelos */}
            <div className="border border-border rounded-xl overflow-hidden divide-y divide-border/60 max-h-[420px] overflow-y-auto">
                {loadingCatalog ? (
                    <div className="p-8 text-center flex flex-col items-center gap-2">
                        <RotateCwIcon size={24} className="animate-spin text-primary" />
                        <span className="text-xs text-neutral/60">Cargando catálogo en vivo desde OpenRouter...</span>
                    </div>
                ) : displayModels.length === 0 ? (
                    <div className="p-8 text-center text-xs text-neutral/60">
                        No se encontraron modelos con los filtros seleccionados.
                    </div>
                ) : (
                    displayModels.map((m) => {
                        return (
                            <div
                                key={m.id}
                                className={`p-4 flex items-center justify-between gap-3 transition ${
                                    m.isDefault
                                        ? 'bg-primary/5'
                                        : m.isEnabled
                                        ? 'bg-surface hover:bg-tertiary/60'
                                        : 'bg-background/40 opacity-75 hover:opacity-100 hover:bg-tertiary/60'
                                }`}
                            >
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h4 className="text-xs font-bold text-heading truncate">{m.name}</h4>
                                        <code className="text-badge font-mono px-1.5 py-0.5 rounded bg-tertiary text-body">
                                            {m.id}
                                        </code>
                                        {m.is_free && (
                                            <span className="text-badge font-bold px-1.5 py-0.5 rounded bg-success-bg text-success border border-success-border">
                                                GRATIS
                                            </span>
                                        )}
                                        {m.is_vision && (
                                            <span className="text-badge font-semibold px-1.5 py-0.5 rounded bg-secondary text-primary">
                                                Visión
                                            </span>
                                        )}
                                        {m.isDefault && (
                                            <span className="text-badge font-bold px-2 py-0.5 rounded-full bg-warning-bg text-warning border border-warning-border flex items-center gap-1">
                                                <StarIcon size={10} className="fill-warning text-warning" />
                                                RECOMENDADO / DEFECTO
                                            </span>
                                        )}
                                        {m.isGhost && (
                                            <span className="text-badge font-bold px-2 py-0.5 rounded-full bg-warning-bg text-warning border border-warning-border flex items-center gap-1">
                                                <AlertCircleIcon size={10} />
                                                No encontrado en OpenRouter
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-micro text-neutral/70 mt-1 line-clamp-2">{m.description}</p>
                                    <div className="flex items-center gap-3 mt-1 text-badge text-neutral/50">
                                        {m.context_length > 0 && (
                                            <span>Contexto: {(m.context_length / 1000).toFixed(0)}k tokens</span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    {/* Botón Recomendado / Defecto */}
                                    {m.isEnabled && (
                                        <button
                                            type="button"
                                            onClick={() => onDefaultModelChange(m.id)}
                                            className={`p-2 rounded-lg transition text-xs flex items-center gap-1 font-semibold ${
                                                m.isDefault
                                                    ? 'text-warning bg-warning-bg border border-warning-border cursor-default'
                                                    : 'text-neutral/50 hover:text-warning hover:bg-warning-bg'
                                            }`}
                                            title={m.isDefault ? 'Modelo predeterminado actual' : 'Establecer como modelo por defecto'}
                                        >
                                            <StarIcon size={15} className={m.isDefault ? 'fill-warning text-warning' : ''} />
                                            <span className="hidden md:inline">{m.isDefault ? 'Defecto' : 'Hacer Defecto'}</span>
                                        </button>
                                    )}

                                    {/* Switch Habilitar para Docentes */}
                                    <button
                                        type="button"
                                        onClick={() => handleToggleModel(m)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                                            m.isEnabled
                                                ? 'bg-success text-white hover:opacity-90 shadow-sm'
                                                : 'bg-tertiary text-neutral hover:bg-secondary/40'
                                        }`}
                                    >
                                        {m.isEnabled ? (
                                            <>
                                                <CheckIcon size={13} /> Habilitado
                                            </>
                                        ) : (
                                            'Deshabilitado'
                                        )}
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
