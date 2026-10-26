import React, { useState, useEffect } from 'react';
import { SearchIcon, StarIcon, RotateCwIcon, SparklesIcon, CheckIcon } from '../../icons/react/Icons';
import { AdminIaService } from '../../../services/AdminIaService';
import type { ModeloLlmInfo, OpenRouterCatalogModel } from '../../../types/database.types';

interface LlmCatalogSectionProps {
    availableModels: ModeloLlmInfo[];
    defaultModel: string;
    onAvailableModelsChange: (models: ModeloLlmInfo[]) => void;
    onDefaultModelChange: (modelId: string) => void;
}

export const LlmCatalogSection: React.FC<LlmCatalogSectionProps> = ({
    availableModels,
    defaultModel,
    onAvailableModelsChange,
    onDefaultModelChange,
}) => {
    const [catalog, setCatalog] = useState<OpenRouterCatalogModel[]>([]);
    const [loadingCatalog, setLoadingCatalog] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterCategory, setFilterCategory] = useState<'all' | 'free' | 'enabled'>('enabled');

    useEffect(() => {
        loadCatalog();
    }, []);

    const loadCatalog = async () => {
        setLoadingCatalog(true);
        try {
            const res = await AdminIaService.getCatalog();
            setCatalog(res.models || []);
        } catch (err) {
            console.error('Error al cargar catálogo de OpenRouter:', err);
        } finally {
            setLoadingCatalog(false);
        }
    };

    // Toggle para habilitar/deshabilitar modelo para docentes
    const handleToggleModel = (model: OpenRouterCatalogModel | ModeloLlmInfo) => {
        const isCurrentlyEnabled = availableModels.some((m) => m.id === model.id);
        let updated: ModeloLlmInfo[];

        if (isCurrentlyEnabled) {
            // Evitar deshabilitar si es el único o si es el modelo por defecto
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
                nombre: (model as any).name || model.id,
                es_defecto: false,
                es_gratuito: (model as any).is_free ?? true,
                descripcion: (model as any).description || 'Modelo generativo habilitado por el administrador.',
            };
            updated = [...availableModels, newModel];
        }

        onAvailableModelsChange(updated);
    };

    // Filtrar modelos
    const filteredModels = catalog.filter((m) => {
        if (m.is_embedding) return false; // Solo modelos LLM / generativos aquí

        const matchesSearch =
            m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            m.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
            m.description.toLowerCase().includes(searchTerm.toLowerCase());

        if (!matchesSearch) return false;

        const isEnabled = availableModels.some((a) => a.id === m.id);

        if (filterCategory === 'free') return m.is_free;
        if (filterCategory === 'enabled') return isEnabled;
        return true;
    });

    return (
        <div className="bg-surface rounded-2xl border border-border p-6 shadow-sm flex flex-col gap-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-border/60 pb-4">
                <div>
                    <h3 className="text-lg font-bold text-headline flex items-center gap-2">
                        <SparklesIcon size={18} className="text-primary" />
                        Modelos Generativos para Docentes (LLMs)
                    </h3>
                    <p className="text-xs text-neutral/70 mt-1">
                        Selecciona qué modelos podrán utilizar los docentes para la creación inteligente de evaluaciones e instrumentos, y establece el modelo recomendado por defecto.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={loadCatalog}
                    disabled={loadingCatalog}
                    className="self-start md:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-neutral/80 hover:bg-neutral-50 transition"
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
                        aria-label="Buscar modelos de IA"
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
                        <span className="text-xs text-neutral/60">Cargando catálogo desde OpenRouter...</span>
                    </div>
                ) : filteredModels.length === 0 ? (
                    <div className="p-8 text-center text-xs text-neutral/60">
                        No se encontraron modelos con los filtros seleccionados.
                    </div>
                ) : (
                    filteredModels.map((m) => {
                        const isEnabled = availableModels.some((a) => a.id === m.id);
                        const isDefault = defaultModel === m.id;

                        return (
                            <div
                                key={m.id}
                                className={`p-4 flex items-center justify-between gap-3 transition ${
                                    isDefault
                                        ? 'bg-primary/5'
                                        : isEnabled
                                        ? 'bg-surface hover:bg-neutral-50/70'
                                        : 'bg-background/40 opacity-75 hover:opacity-100 hover:bg-neutral-50/50'
                                }`}
                            >
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h4 className="text-xs font-bold text-headline truncate">{m.name}</h4>
                                        <code className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-700">
                                            {m.id}
                                        </code>
                                        {m.is_free && (
                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                                GRATIS
                                            </span>
                                        )}
                                        {m.is_multimodal && (
                                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                                                Visión
                                            </span>
                                        )}
                                        {isDefault && (
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                                                <StarIcon size={10} className="fill-amber-500 text-amber-500" />
                                                RECOMENDADO / DEFECTO
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-neutral/70 mt-1 line-clamp-2">{m.description}</p>
                                    <div className="flex items-center gap-3 mt-1 text-[10px] text-neutral/50">
                                        <span>Contexto: {(m.context_length / 1000).toFixed(0)}k tokens</span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    {/* Botón Recomendado / Defecto */}
                                    {isEnabled && (
                                        <button
                                            type="button"
                                            onClick={() => onDefaultModelChange(m.id)}
                                            className={`p-2 rounded-lg transition text-xs flex items-center gap-1 font-semibold ${
                                                isDefault
                                                    ? 'text-amber-700 bg-amber-50 border border-amber-200 cursor-default'
                                                    : 'text-neutral/50 hover:text-amber-600 hover:bg-amber-50'
                                            }`}
                                            title={isDefault ? 'Modelo predeterminado actual' : 'Establecer como modelo por defecto'}
                                        >
                                            <StarIcon size={15} className={isDefault ? 'fill-amber-500 text-amber-500' : ''} />
                                            <span className="hidden md:inline">{isDefault ? 'Defecto' : 'Hacer Defecto'}</span>
                                        </button>
                                    )}

                                    {/* Switch Habilitar para Docentes */}
                                    <button
                                        type="button"
                                        onClick={() => handleToggleModel(m)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                                            isEnabled
                                                ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                                                : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                                        }`}
                                    >
                                        {isEnabled ? (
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
