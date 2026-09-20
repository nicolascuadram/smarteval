import React from 'react';
import type { TipoDocumentoAcademico, QrCornerPosition } from '../../../types/database.types';

export interface FileMetadataFormProps {
    tipoDoc: TipoDocumentoAcademico;
    onTipoDocChange: (val: TipoDocumentoAcademico) => void;
    isScheduled: boolean;
    onIsScheduledChange: (val: boolean) => void;
    scheduledDate: string;
    onScheduledDateChange: (val: string) => void;
    isPdf?: boolean;
    injectQr: boolean;
    onInjectQrChange: (val: boolean) => void;
    qrPosition: QrCornerPosition;
    onQrPositionChange: (val: QrCornerPosition) => void;
    isContextoIa?: boolean;
    onIsContextoIaChange?: (val: boolean) => void;
    disabled?: boolean;
}

const QR_POSITIONS: Array<{ id: QrCornerPosition; label: string }> = [
    { id: 'TOP_RIGHT', label: 'Superior Derecha (Recomendada)' },
    { id: 'TOP_LEFT', label: 'Superior Izquierda' },
    { id: 'BOTTOM_RIGHT', label: 'Inferior Derecha' },
    { id: 'BOTTOM_LEFT', label: 'Inferior Izquierda' },
];

export const FileMetadataForm: React.FC<FileMetadataFormProps> = ({
    tipoDoc,
    onTipoDocChange,
    isScheduled,
    onIsScheduledChange,
    scheduledDate,
    onScheduledDateChange,
    isPdf = false,
    injectQr,
    onInjectQrChange,
    qrPosition,
    onQrPositionChange,
    isContextoIa = false,
    onIsContextoIaChange,
    disabled = false,
}) => {
    return (
        <div className="flex flex-col gap-4">
            {/* Tipo de Documento */}
            <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-heading">
                    Tipo de Documento
                    <span className="text-error"> *</span>
                </label>
                <select
                    value={tipoDoc}
                    onChange={(e) => onTipoDocChange(e.target.value as TipoDocumentoAcademico)}
                    className="bg-white border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer disabled:opacity-50"
                    disabled={disabled}
                    required
                >
                    <option value="DOCUMENTO">Documento (Prueba, Tarea, Laboratorio, Guía)</option>
                    <option value="INSTRUMENTO">Instrumento (Rúbrica, Pauta, Solucionario)</option>
                    <option value="APOYO">Apoyo (Lectura complementaria, Diapositiva, Imagen)</option>
                </select>
            </div>

            {/* Control de Disponibilidad Temporal */}
            <div className="flex flex-col gap-2 pt-4 border-t border-border/60">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-heading">
                    <input
                        type="checkbox"
                        checked={isScheduled}
                        onChange={(e) => onIsScheduledChange(e.target.checked)}
                        className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                        disabled={disabled}
                    />
                    <span>Configurar Disponibilidad</span>
                </label>

                {isScheduled && (
                    <input
                        type="datetime-local"
                        value={scheduledDate}
                        onChange={(e) => onScheduledDateChange(e.target.value)}
                        className="bg-white border border-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        required={isScheduled}
                        disabled={disabled}
                    />
                )}
                {!isScheduled && (
                    <span className="text-[11px] text-placeholder">
                        El archivo será inmediatamente visible para los estudiantes.
                    </span>
                )}
            </div>

            {/* Inyección QR (Solo para PDFs) */}
            {isPdf && (
                <div className="flex flex-col gap-2.5 pt-4 border-t border-border/60">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-heading">
                        <input
                            type="checkbox"
                            checked={injectQr}
                            onChange={(e) => onInjectQrChange(e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                            disabled={disabled}
                        />
                        <span>Inyectar código QR de acceso en el PDF</span>
                    </label>

                    {injectQr && (
                        <div className="bg-tertiary/60 p-3 rounded-xl border border-border/60 flex flex-col gap-2 animate-in fade-in duration-100">
                            <label className="text-[11px] font-bold text-neutral uppercase tracking-wider">
                                Posición del Código QR (Página 1)
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {QR_POSITIONS.map((pos) => (
                                    <button
                                        key={pos.id}
                                        type="button"
                                        onClick={() => onQrPositionChange(pos.id)}
                                        disabled={disabled}
                                        className={`px-3 py-2 text-xs rounded-lg border text-left font-medium transition-all cursor-pointer ${
                                            qrPosition === pos.id
                                                ? 'border-primary bg-primary/10 text-primary font-bold shadow-2xs'
                                                : 'border-border bg-white text-neutral hover:text-heading hover:bg-neutral/5'
                                        }`}
                                    >
                                        {pos.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Contexto para Inteligencia Artificial (RAG) */}
            {onIsContextoIaChange && (
                <div className="flex flex-col gap-2 pt-4 border-t border-border/60">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={isContextoIa}
                            onChange={(e) => onIsContextoIaChange(e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary w-4 h-4 mt-0.5 cursor-pointer"
                            disabled={disabled}
                        />
                        <div className="flex flex-col">
                            <span className="text-xs font-semibold text-heading flex items-center gap-1.5">
                                Indexar como Contexto para IA
                                <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-primary/10 text-primary uppercase">
                                    RAG
                                </span>
                            </span>
                            <span className="text-[11px] text-placeholder mt-0.5 leading-tight">
                                Permite que este documento sea analizado para que el asistente genere evaluaciones, rúbricas y pautas basadas en su contenido.
                            </span>
                        </div>
                    </label>
                </div>
            )}
        </div>
    );
};
