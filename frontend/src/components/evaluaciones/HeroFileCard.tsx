import React from 'react';
import {
    FileTextIcon,
    FileSlidersIcon,
    DownloadIcon,
    BookOpenIcon,
    CircleCheckIcon,
    EyeIcon,
} from '@components/icons/react/Icons';
import { formatFecha } from '@core/utils/formatters';
import type { Archivo } from '@core/types/database.types';

interface HeroFileCardProps {
    file: Archivo | null;
    category: 'DOCUMENTO' | 'INSTRUMENTO';
    onOpen: (file: Archivo) => void;
}

export const HeroFileCard: React.FC<HeroFileCardProps> = ({
    file,
    category,
    onOpen,
}) => {
    const isDoc = category === 'DOCUMENTO';
    const titleLabel = isDoc ? 'Documento Oficial' : 'Instrumento de Corrección';
    const subLabel = isDoc ? 'Enunciado de la evaluación' : 'Pauta oficial o rúbrica';
    const Icon = isDoc ? FileTextIcon : FileSlidersIcon;

    if (!file) {
        return (
            <div className="bg-surface border border-dashed border-border rounded-3xl p-6 shadow-2xs flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral px-3 py-1 bg-secondary rounded-full uppercase tracking-wider flex items-center gap-1.5">
                        <Icon size={14} />
                        {titleLabel}
                    </span>
                    <span className="text-xs font-semibold text-neutral bg-secondary px-2.5 py-0.5 rounded-full">
                        No disponible
                    </span>
                </div>
                <div className="py-2">
                    <h3 className="text-base font-bold text-neutral line-clamp-1">
                        {isDoc ? 'Enunciado no publicado' : 'Pauta no publicada'}
                    </h3>
                    <p className="text-xs text-placeholder mt-1">
                        {isDoc
                            ? 'El equipo docente aún no ha liberado el enunciado oficial.'
                            : 'La pauta o rúbrica de corrección será liberada próximamente.'}
                    </p>
                </div>
                <div className="pt-3 border-t border-border/60 text-xs text-placeholder">
                    SmartEval • Repositorio Oficial
                </div>
            </div>
        );
    }

    const formatBadge = file.tipo_mime.split('/')[1]?.toUpperCase() || 'PDF';

    return (
        <div className="bg-surface border-2 border-primary/20 hover:border-primary/40 rounded-3xl p-6 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between gap-5 group">
            <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-primary px-3 py-1 bg-primary/10 rounded-full uppercase tracking-wider flex items-center gap-1.5">
                        <Icon size={14} />
                        {titleLabel}
                    </span>
                    <span className="text-xs font-semibold text-success bg-success-bg border border-success-border px-2.5 py-0.5 rounded-full flex items-center gap-1">
                        <CircleCheckIcon size={13} />
                        Oficial
                    </span>
                </div>

                <div>
                    <h3 className="text-lg font-bold text-heading group-hover:text-primary transition-colors line-clamp-2">
                        {file.nombre}
                    </h3>
                    <p className="text-xs text-neutral mt-1">
                        {subLabel}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral">
                    <span className="px-2 py-0.5 rounded bg-secondary font-semibold uppercase text-heading text-[11px]">
                        {formatBadge}
                    </span>
                    <span>•</span>
                    <span className="tabular-nums">Publicado el {formatFecha(file.created_at)}</span>
                </div>
            </div>

            <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
                <button
                    type="button"
                    onClick={() => onOpen(file)}
                    className="flex-1 py-2.5 px-4 min-h-[40px] rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
                >
                    <BookOpenIcon size={15} />
                    <span>Ver {isDoc ? 'Enunciado' : 'Pauta'}</span>
                </button>

                <a
                    href={`/api/archivos/${file.id}?download=1`}
                    download
                    className="p-2.5 min-w-[40px] min-h-[40px] rounded-xl border border-border bg-surface hover:bg-secondary text-heading text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary transition-colors flex items-center justify-center shrink-0 cursor-pointer"
                    title="Descargar archivo"
                    aria-label={`Descargar archivo ${file.nombre}`}
                >
                    <DownloadIcon size={16} />
                </a>
            </div>
        </div>
    );
};
