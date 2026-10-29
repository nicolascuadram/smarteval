import React, { useState } from 'react';
import { EyeIcon, EyeOffIcon, RotateCwIcon, CheckIcon, AlertCircleIcon } from '../../icons/react/Icons';
import { AdminIaService } from '../../../services/AdminIaService';
import type { ValidateKeyResponse } from '../../../types/database.types';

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
                    <h3 className="text-lg font-bold text-headline flex items-center gap-2">
                        Clave de API de OpenRouter
                        {hasKey && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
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
                <label htmlFor="openrouter-api-key" className="text-xs font-semibold text-headline">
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
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold transition disabled:opacity-50"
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
                    <span className="text-[11px] text-neutral/60">
                        La clave actual está activa y protegida en el servidor. Deja este campo vacío si no deseas cambiarla.
                    </span>
                )}
            </div>

            {/* Resultado de Validación */}
            {validationResult && (
                <div
                    className={`p-4 rounded-xl border flex flex-col gap-2 text-xs transition ${
                        validationResult.valid
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                            : 'bg-rose-50/70 border-rose-200 text-rose-900'
                    }`}
                >
                    <div className="flex items-center gap-2 font-bold">
                        {validationResult.valid ? (
                            <>
                                <CheckIcon size={16} className="text-emerald-600" />
                                <span>Conexión exitosa con OpenRouter</span>
                            </>
                        ) : (
                            <>
                                <AlertCircleIcon size={16} className="text-rose-600" />
                                <span>Error de autenticación en OpenRouter</span>
                            </>
                        )}
                    </div>
                    <p className="text-[11px] text-neutral/80">{validationResult.message}</p>
                    {validationResult.valid && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-emerald-200/60 text-[11px]">
                            <div>
                                <span className="text-neutral/60 block">Etiqueta:</span>
                                <span className="font-semibold">{validationResult.label || 'Principal'}</span>
                            </div>
                            <div>
                                <span className="text-neutral/60 block">Nivel de cuenta:</span>
                                <span className="font-semibold">{validationResult.is_free_tier ? 'Cuenta Free Tier' : 'Cuenta con Créditos'}</span>
                            </div>
                            <div>
                                <span className="text-neutral/60 block">Consumo acumulado:</span>
                                <span className="font-semibold">${validationResult.usage?.toFixed(4) || '0.0000'} USD</span>
                            </div>
                            <div>
                                <span className="text-neutral/60 block">Límite asignado:</span>
                                <span className="font-semibold">{validationResult.limit ? `$${validationResult.limit} USD` : 'Sin límite fijado'}</span>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
