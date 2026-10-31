import React, { useState, useEffect } from 'react';
import { RotateCwIcon, CheckIcon, SparklesIcon, XIcon } from '@components/icons/react/Icons';
import { AdminIaService } from '@services/AdminIaService';
import type { ConfiguracionIA, ModeloLlmInfo, OpenRouterCatalogModel } from '@core/types/database.types';
import { ApiKeySection } from './ApiKeySection';
import { LlmCatalogSection } from './LlmCatalogSection';
import { EmbeddingSection } from './EmbeddingSection';
import { VlmSection } from './VlmSection';

export const ConfiguracionIaView: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [config, setConfig] = useState<ConfiguracionIA | null>(null);

    // Estado local editable
    const [apiKeyInput, setApiKeyInput] = useState('');
    const [embeddingModel, setEmbeddingModel] = useState('openai/text-embedding-3-small');
    const [embeddingDimension, setEmbeddingDimension] = useState(1536);
    const [vlmModel, setVlmModel] = useState('google/gemini-2.5-flash');
    const [defaultLlmModel, setDefaultLlmModel] = useState('google/gemini-2.5-flash');
    const [availableLlms, setAvailableLlms] = useState<ModeloLlmInfo[]>([]);

    // Feedback de guardado
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // Catálogo unificado de OpenRouter
    const [catalog, setCatalog] = useState<OpenRouterCatalogModel[]>([]);
    const [loadingCatalog, setLoadingCatalog] = useState(false);

    useEffect(() => {
        loadConfig();
        loadCatalog(false);
    }, []);

    const loadCatalog = async (forceRefresh = false) => {
        setLoadingCatalog(true);
        try {
            const res = await AdminIaService.getCatalog(forceRefresh);
            setCatalog(res.models || []);
        } catch (err: any) {
            console.error('Error al cargar catálogo de OpenRouter:', err);
        } finally {
            setLoadingCatalog(false);
        }
    };

    const loadConfig = async () => {
        setLoading(true);
        setErrorMessage(null);
        try {
            const data = await AdminIaService.getConfig();
            setConfig(data);
            setEmbeddingModel(data.modelo_embedding || 'openai/text-embedding-3-small');
            setEmbeddingDimension(data.dimension_embedding || 1536);
            setVlmModel(data.modelo_vlm || 'google/gemini-2.5-flash');
            setDefaultLlmModel(data.modelo_llm_defecto || 'google/gemini-2.5-flash');
            setAvailableLlms(data.modelos_llm_disponibles || []);
        } catch (err: any) {
            console.error('Error al cargar configuración de IA:', err);
            setErrorMessage(err.message || 'Error al conectar con el servidor.');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        setSaveSuccess(false);
        setErrorMessage(null);

        try {
            const payload: any = {
                modelo_embedding: embeddingModel,
                dimension_embedding: embeddingDimension,
                modelo_vlm: vlmModel,
                modelo_llm_defecto: defaultLlmModel,
                modelos_llm_disponibles: availableLlms,
            };

            // Solo enviar la API Key si el usuario escribió algo nuevo
            if (apiKeyInput.trim()) {
                payload.openrouter_api_key = apiKeyInput.trim();
            }

            const updated = await AdminIaService.updateConfig(payload);
            setConfig(updated);
            if (apiKeyInput.trim()) {
                loadCatalog(true);
            }
            setApiKeyInput(''); // Limpiar el input tras guardado exitoso
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 4000);
        } catch (err: any) {
            console.error('Error al guardar configuración de IA:', err);
            setErrorMessage(err.message || 'Error al persistir la configuración.');
        } finally {
            setSaving(false);
        }
    };

    // Detección de cambios pendientes
    const isLlmsEqual = () => {
        const current = availableLlms.map((m) => `${m.id}:${m.es_defecto}`).sort().join(',');
        const saved = (config?.modelos_llm_disponibles || []).map((m) => `${m.id}:${m.es_defecto}`).sort().join(',');
        return current === saved;
    };

    const hasChanges = Boolean(
        apiKeyInput.trim().length > 0 ||
        (config && embeddingModel !== (config.modelo_embedding || 'openai/text-embedding-3-small')) ||
        (config && embeddingDimension !== (config.dimension_embedding || 1536)) ||
        (config && vlmModel !== (config.modelo_vlm || 'google/gemini-2.5-flash')) ||
        (config && defaultLlmModel !== (config.modelo_llm_defecto || 'google/gemini-2.5-flash')) ||
        (config && !isLlmsEqual())
    );

    const handleDiscard = () => {
        if (!config) return;
        setApiKeyInput('');
        setEmbeddingModel(config.modelo_embedding || 'openai/text-embedding-3-small');
        setEmbeddingDimension(config.dimension_embedding || 1536);
        setVlmModel(config.modelo_vlm || 'google/gemini-2.5-flash');
        setDefaultLlmModel(config.modelo_llm_defecto || 'google/gemini-2.5-flash');
        setAvailableLlms(config.modelos_llm_disponibles || []);
        setSaveSuccess(false);
        setErrorMessage(null);
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
                <RotateCwIcon size={32} className="animate-spin text-primary" />
                <span className="text-xs font-semibold text-neutral/70">
                    Cargando configuración de Inteligencia Artificial...
                </span>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6">
            {/* Encabezado Principal */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-heading tracking-tight flex items-center gap-2.5">
                        <SparklesIcon size={26} className="text-primary" />
                        Configuración de Inteligencia Artificial
                    </h1>
                    <p className="text-sm text-neutral/70 mt-1 max-w-3xl">
                        Administra las credenciales de OpenRouter, define qué modelos generativos tendrán acceso los docentes y ajusta los parámetros de vectorización para el sistema RAG.
                    </p>
                </div>
            </div>

            {/* Banner de Estado y Control de Cambios (Al inicio) */}
            {hasChanges ? (
                <div className="bg-warning-bg border border-warning-border rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="flex items-center gap-3">
                        <span className="flex h-3 w-3 relative">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-warning/70 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-warning"></span>
                        </span>
                        <div>
                            <span className="text-xs font-bold text-heading block">
                                Tienes cambios sin guardar
                            </span>
                            <span className="text-micro text-warning">
                                Los cambios surtirán efecto de inmediato en todas las evaluaciones y procesos de RAG al guardar.
                            </span>
                        </div>
                    </div>
                    <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                        <button
                            type="button"
                            onClick={handleDiscard}
                            disabled={saving}
                            className="px-3.5 py-1.5 rounded-xl border border-warning-border bg-surface hover:bg-warning/10 text-xs font-bold text-warning transition disabled:opacity-50"
                        >
                            Descartar
                        </button>
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={saving}
                            className="inline-flex items-center gap-2 px-5 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-sm transition disabled:opacity-50"
                        >
                            {saving ? (
                                <>
                                    <RotateCwIcon size={13} className="animate-spin" /> Guardando...
                                </>
                            ) : (
                                'Guardar Configuración'
                            )}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="bg-surface border border-border/80 rounded-2xl px-4 py-3 shadow-xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-neutral/70">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-success-bg text-success border border-success-border">
                            <CheckIcon size={12} /> Guardado
                        </span>
                        <span className="hidden sm:inline">
                            La configuración del sistema está sincronizada y activa para todas las evaluaciones y procesos de RAG.
                        </span>
                    </div>
                    {config?.updated_at && (
                        <span className="text-micro text-neutral/50 font-mono">
                            Última actualización: {new Date(config.updated_at).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                    )}
                </div>
            )}

            {/* Mensajes de Estado Global (Error o Éxito) */}
            {errorMessage && (
                <div className="p-4 rounded-xl bg-error-bg border border-error-border text-error text-xs font-semibold flex items-center justify-between">
                    <span>{errorMessage}</span>
                    <button
                        type="button"
                        onClick={() => setErrorMessage(null)}
                        aria-label="Cerrar mensaje de error"
                        className="text-error hover:opacity-80 ml-2 p-1 rounded"
                    >
                        <XIcon size={16} />
                    </button>
                </div>
            )}

            {saveSuccess && (
                <div className="p-4 rounded-xl bg-success-bg border border-success-border text-success text-xs font-semibold flex items-center gap-2">
                    <CheckIcon size={16} className="text-success" />
                    <span>¡Configuración de IA actualizada y propagada con éxito!</span>
                </div>
            )}

            {/* Secciones de Configuración */}
            <div className="flex flex-col gap-6">
                {/* 1. Clave API OpenRouter */}
                <ApiKeySection
                    hasKey={config?.has_api_key ?? false}
                    maskedKey={config?.openrouter_api_key_masked}
                    apiKeyInput={apiKeyInput}
                    onApiKeyChange={setApiKeyInput}
                />

                {/* 2. Catálogo de Modelos LLM para Docentes */}
                <LlmCatalogSection
                    catalog={catalog}
                    loadingCatalog={loadingCatalog}
                    onRefreshCatalog={() => loadCatalog(true)}
                    availableModels={availableLlms}
                    defaultModel={defaultLlmModel}
                    onAvailableModelsChange={setAvailableLlms}
                    onDefaultModelChange={setDefaultLlmModel}
                />

                {/* 3. Ingestión Vectorial / Embeddings con Sonda Dimensional */}
                <EmbeddingSection
                    catalog={catalog}
                    loadingCatalog={loadingCatalog}
                    currentModel={embeddingModel}
                    currentDbDimension={embeddingDimension}
                    onModelChange={setEmbeddingModel}
                    onDimensionMigrated={setEmbeddingDimension}
                />

                {/* 4. Modelo VLM para Diagramas */}
                <VlmSection
                    catalog={catalog}
                    loadingCatalog={loadingCatalog}
                    currentVlmModel={vlmModel}
                    onVlmModelChange={setVlmModel}
                />
            </div>
        </div>
    );
};
