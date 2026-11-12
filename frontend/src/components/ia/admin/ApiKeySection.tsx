import React, { useState } from 'react';
import { EyeIcon, EyeOffIcon, RotateCwIcon, CheckIcon, AlertCircleIcon } from '@components/icons/react/Icons';
import { AdminIaService } from '@services/AdminIaService';
import type { ValidateKeyResponse } from '@core/types/database.types';

interface ApiKeySectionProps {
    maskedKey?: string;
    hasKey: boolean;
    apiKeyInput: string;
    onApiKeyChange: (value: string) => void;
}

export const ApiKeySection: React.FC<ApiKeySectionProps> = ({
    maskedKey,
    hasKey,
    apiKeyInput,
    onApiKeyChange,
}) => {
    const [showKey, setShowKey] = useState(false);
    const [validating, setValidating] = useState(false);
    const [validationResult, setValidationResult] = useState<ValidateKeyResponse | null>(null);

    const handleValidate = async () => {
        setValidating(true);
        setValidationResult(null);
        try {
            const res = await AdminIaService.validateKey(apiKeyInput || undefined);
            setValidationResult(res);
        } catch (err: any) {
            setValidationResult({
                valid: false,
                message: err.message || 'Error de conexión con OpenRouter.',
            });
        } finally {
            setValidating(false);
        }
    };

    return (
        <div className="bg-surface rounded-2xl border border-border p-6 shadow-sm flex flex-col gap-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-border/60 pb-4">
                <div>
                    <h3 className="text-lg font-bold text-heading flex items-center gap-2">
                        Clave de API de OpenRouter
                        {hasKey && (
                            <span className="inline-flex items-center gap-1 text-micro font-bold px-2.5 py-0.5 rounded-full bg-success-bg text-success border border-success-border">
                                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse"></span>
                                Configurada
                            </span>
                        )}
                    </h3>
                    <p className="text-xs text-neutral/70 mt-1">
                        Esta clave se utiliza de forma global para la generación de evaluaciones, rúbricas y embeddings en SmartEval.
                    </p>
                </div>
            </div>

            <div className="flex flex-col gap-3">
                <label htmlFor="openrouter-api-key" className="text-xs font-semibold text-heading">
                    {hasKey ? 'Modificar o ingresar nueva API Key:' : 'Ingresar API Key:'}
                </label>
                <form onSubmit={(e) => e.preventDefault()} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="relative flex-1">
                        <input
                            type={showKey ? 'text' : 'password'}
                            id="openrouter-api-key"
                            name="apiKey"
                            autoComplete="off"
                            value={apiKeyInput}
                            onChange={(e) => onApiKeyChange(e.target.value)}
                            placeholder={hasKey ? `Actual: ${maskedKey || '••••••••'}` : 'sk-or-v1-••••••••••••••••'}
                            className="w-full pl-3 pr-10 py-2.5 text-sm bg-background rounded-xl border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition font-mono"
                        />
                        <button
                            type="button"
                            onClick={() => setShowKey(!showKey)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral/50 hover:text-neutral transition"
                            title={showKey ? 'Ocultar clave' : 'Mostrar clave'}
                        >
                            {showKey ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={handleValidate}
                        disabled={validating || (!apiKeyInput && !hasKey)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-tertiary hover:bg-secondary/40 text-heading border border-border text-xs font-bold transition disabled:opacity-50"
                    >
                        {validating ? (
                            <>
                                <RotateCwIcon size={14} className="animate-spin" /> Verificando...
                            </>
                        ) : (
                            'Probar Conexión'
                        )}
                    </button>
                </form>
                {hasKey && !apiKeyInput && (
                    <span className="text-micro text-neutral/60">
                        La clave actual está activa y protegida en el servidor. Deja este campo vacío si no deseas cambiarla.
                    </span>
                )}
            </div>

            {/* Resultado de Validación */}
            {validationResult && (
                <div
                    className={`p-4 rounded-xl border flex flex-col gap-2 text-xs transition ${
                        validationResult.valid
                            ? 'bg-success-bg border-success-border text-heading'
                            : 'bg-error-bg border-error-border text-heading'
                    }`}
                >
                    <div className="flex items-center gap-2 font-bold">
                        {validationResult.valid ? (
                            <>
                                <CheckIcon size={16} className="text-success" />
                                <span>Conexión exitosa con OpenRouter</span>
                            </>
                        ) : (
                            <>
                                <AlertCircleIcon size={16} className="text-error" />
                                <span>Error de autenticación en OpenRouter</span>
                            </>
                        )}
                    </div>
                    <p className="text-micro text-body">{validationResult.message}</p>
                    {validationResult.valid && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-success-border text-micro">
                            <div>
                                <span className="text-neutral block">Etiqueta:</span>
                                <span className="font-semibold text-heading">{validationResult.label || 'Principal'}</span>
                            </div>
                            <div>
                                <span className="text-neutral block">Nivel de cuenta:</span>
                                <span className="font-semibold text-heading">{validationResult.is_free_tier ? 'Cuenta Free Tier' : 'Cuenta con Créditos'}</span>
                            </div>
                            <div>
                                <span className="text-neutral block">Consumo acumulado:</span>
                                <span className="font-semibold text-heading tabular-nums">${validationResult.usage?.toFixed(4) || '0.0000'} USD</span>
                            </div>
                            <div>
                                <span className="text-neutral block">Límite asignado:</span>
                                <span className="font-semibold text-heading tabular-nums">{validationResult.limit ? `$${validationResult.limit} USD` : 'Sin límite fijado'}</span>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
