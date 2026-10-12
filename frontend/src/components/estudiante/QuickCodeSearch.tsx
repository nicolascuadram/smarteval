import React, { useState } from 'react';
import { SearchIcon, ArrowRightIcon, XIcon } from '../icons/react/Icons';

export const QuickCodeSearch: React.FC = () => {
    const [code, setCode] = useState('');
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        let cleanCode = code.trim();
        if (!cleanCode) {
            setError('Ingresa el código o identificador de la evaluación.');
            return;
        }

        // Si el usuario pegó una URL completa, extraer el slug o id
        if (cleanCode.includes('/e/')) {
            const parts = cleanCode.split('/e/');
            cleanCode = parts[parts.length - 1].split('?')[0].split('#')[0];
        }

        // Remover barras iniciales o finales
        cleanCode = cleanCode.replace(/^\/+|\/+$/g, '').toLowerCase();

        if (!cleanCode) {
            setError('El formato del código no es válido.');
            return;
        }

        window.location.href = `/e/${cleanCode}`;
    };

    return (
        <div className="bg-white border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col gap-3">
            <div className="flex flex-col gap-0.5">
                <h3 className="text-sm font-bold text-heading flex items-center gap-1.5">
                    <SearchIcon size={16} className="text-primary" />
                    <span>Ingreso Directo por Código</span>
                </h3>
                <p className="text-xs text-neutral">
                    ¿Tienes el código de tu evaluación? Escríbelo para acceder de inmediato al repositorio.
                </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                    <input
                        type="text"
                        value={code}
                        onChange={(e) => {
                            setCode(e.target.value);
                            if (error) setError(null);
                        }}
                        placeholder="Ej: bio101-p1 o código alfanumérico"
                        className="w-full bg-tertiary/40 border border-border rounded-xl pl-3.5 pr-8 py-2.5 text-sm text-heading placeholder:text-placeholder focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all font-mono"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck="false"
                    />
                    {code && (
                        <button
                            type="button"
                            onClick={() => setCode('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-placeholder hover:text-heading p-0.5 rounded-full"
                            aria-label="Limpiar campo"
                        >
                            <XIcon size={14} />
                        </button>
                    )}
                </div>

                <button
                    type="submit"
                    className="btn btn-primary py-2.5 px-4 text-sm font-semibold flex items-center justify-center gap-1.5 shrink-0 rounded-xl shadow-2xs active:scale-95 transition-transform"
                >
                    <span>Ingresar</span>
                    <ArrowRightIcon size={16} />
                </button>
            </form>

            {error && (
                <span className="text-xs text-error font-medium">
                    {error}
                </span>
            )}
        </div>
    );
};
