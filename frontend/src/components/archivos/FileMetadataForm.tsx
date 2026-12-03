import React from 'react';
import type {
    TipoDocumentoAcademico,
    QrCornerPosition,
    EstadoVisibilidadArchivo,
} from '@core/types/database.types';
import { EyeOffIcon, EyeIcon, ClockIcon } from '@components/icons/react/Icons';

export interface FileMetadataFormProps {
    tipoDoc: TipoDocumentoAcademico;
    onTipoDocChange: (val: TipoDocumentoAcademico) => void;
    visibilidad: EstadoVisibilidadArchivo;
    onVisibilidadChange: (val: EstadoVisibilidadArchivo) => void;
    scheduledDate: string;
    onScheduledDateChange: (val: string) => void;
    isPdf?: boolean;
    injectQr: boolean;
    onInjectQrChange: (val: boolean) => void;
    qrPosition: QrCornerPosition;
    onQrPositionChange: (val: QrCornerPosition) => void;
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
    visibilidad,
    onVisibilidadChange,
    scheduledDate,
    onScheduledDateChange,
    isPdf = false,
    injectQr,
    onInjectQrChange,
    qrPosition,
    onQrPositionChange,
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
                    className="bg-surface border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer disabled:opacity-50"
                    disabled={disabled}
                    required
                >
                    <option value="DOCUMENTO">Documento (Prueba, Tarea, Laboratorio, Guía)</option>
                    <option value="INSTRUMENTO">Instrumento (Rúbrica, Pauta, Solucionario)</option>
                    <option value="APOYO">Apoyo (Lectura complementaria, Diapositiva, Imagen)</option>
                </select>
            </div>

            {/* Control de Visibilidad para Estudiantes */}
            <div className="flex flex-col gap-2.5 pt-4 border-t border-border/60">
                <label className="text-sm font-semibold text-heading">
                    Visibilidad para Estudiantes
                </label>

                <div className="grid grid-cols-3 gap-1.5 p-1 bg-tertiary/80 border border-border rounded-xl">
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onVisibilidadChange('OCULTO')}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                            visibilidad === 'OCULTO'
                                ? 'bg-surface text-heading shadow-2xs border border-border font-bold'
                                : 'text-neutral hover:text-heading border border-transparent'
                        }`}
                    >
                        <EyeOffIcon size={14} />
                        <span>Oculto</span>
                    </button>

                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onVisibilidadChange('VISIBLE')}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                            visibilidad === 'VISIBLE'
                                ? 'bg-success-bg text-success shadow-2xs border border-success-border font-bold'
                                : 'text-neutral hover:text-heading border border-transparent'
                        }`}
                    >
                        <EyeIcon size={14} />
                        <span>Visible</span>
                    </button>

                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onVisibilidadChange('PROGRAMADO')}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                            visibilidad === 'PROGRAMADO'
                                ? 'bg-warning-bg text-warning shadow-2xs border border-warning-border font-bold'
                                : 'text-neutral hover:text-heading border border-transparent'
                        }`}
                    >
                        <ClockIcon size={14} />
                        <span>Programado</span>
                    </button>
                </div>

                {visibilidad === 'OCULTO' && (
                    <span className="text-micro text-placeholder leading-relaxed">
                        El archivo permanecerá privado y oculto para los estudiantes hasta que decidas publicarlo.
                    </span>
                )}

                {visibilidad === 'VISIBLE' && (
                    <span className="text-micro text-success leading-relaxed font-medium">
                        El archivo estará disponible de inmediato para los estudiantes y se enviará una notificación.
                    </span>
                )}

                {visibilidad === 'PROGRAMADO' && (
                    <div className="flex flex-col gap-2 animate-in fade-in duration-100">
                        <input
                            type="datetime-local"
                            min={(() => {
                                const now = new Date();
                                return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
                                    .toISOString()
                                    .slice(0, 16);
                            })()}
                            value={scheduledDate}
                            onChange={(e) => onScheduledDateChange(e.target.value)}
                            className="bg-surface border border-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            required
                            disabled={disabled}
                        />
                        <span className="text-micro text-placeholder leading-relaxed">
                            El archivo permanecerá oculto y se revelará automáticamente en la fecha y hora indicadas.
                        </span>
                    </div>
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
                            <label className="text-micro font-bold text-neutral uppercase tracking-wider">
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
                                                : 'border-border bg-surface text-neutral hover:text-heading hover:bg-neutral/5'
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
        </div>
    );
};
