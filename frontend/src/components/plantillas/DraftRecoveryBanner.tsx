import React from 'react';
import { CheckIcon, XIcon } from '@components/icons/react/Icons';

interface DraftRecoveryBannerProps {
    draftAge: string;
    onRestore: () => void;
    onDiscard: () => void;
}

export const DraftRecoveryBanner: React.FC<DraftRecoveryBannerProps> = ({
    draftAge,
    onRestore,
    onDiscard,
}) => {
    return (
        <div className="bg-amber-50 border border-amber-200/80 rounded-2xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs animate-in slide-in-from-top-2 duration-200 shrink-0">
            <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                </div>
                <div className="text-xs">
                    <span className="font-bold text-amber-900">Borrador no guardado recuperado: </span>
                    <span className="text-amber-800">Se encontraron cambios locales ({draftAge}). ¿Deseas restaurar tu trabajo previo?</span>
                </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                <button
                    type="button"
                    onClick={onRestore}
                    className="btn btn-sm btn-primary py-1 px-3 text-xs font-bold gap-1.5 shadow-2xs cursor-pointer"
                >
                    <CheckIcon size={14} />
                    <span>Restaurar</span>
                </button>
                <button
                    type="button"
                    onClick={onDiscard}
                    className="py-1 px-2.5 text-xs font-medium text-amber-800 hover:text-amber-950 hover:bg-amber-100/80 rounded-lg transition-colors cursor-pointer"
                >
                    Descartar
                </button>
            </div>
        </div>
    );
};
