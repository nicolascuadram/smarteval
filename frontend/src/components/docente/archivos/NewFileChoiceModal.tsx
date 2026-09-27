import React from 'react';
import { navigate } from 'astro:transitions/client';
import {
    XIcon,
    PDFIcon,
    TableIcon,
    CheckSquareIcon,
    FileTextIcon,
    DownloadIcon,
} from '../../icons/react/Icons';

interface NewFileChoiceModalProps {
    isOpen: boolean;
    courseId: string;
    evalId: string;
    onClose: () => void;
    onOpenUpload: () => void;
}

export const NewFileChoiceModal: React.FC<NewFileChoiceModalProps> = ({
    isOpen,
    courseId,
    evalId,
    onClose,
    onOpenUpload,
}) => {
    if (!isOpen) return null;

    const basePath = `/docente/curso/${courseId}/evaluacion/${evalId}/plantilla`;

    const handleSelectTemplate = (tipo: string) => {
        navigate(`${basePath}?tipo=${tipo}`);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl border border-border space-y-5 animate-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-3 border-b border-border/70">
                    <div>
                        <h2 className="text-lg font-bold text-heading">Agregar Material a la Evaluación</h2>
                        <p className="text-xs text-neutral mt-0.5">
                            Selecciona si deseas subir un archivo físico o redactar con nuestras plantillas académicas.
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 text-placeholder hover:text-heading hover:bg-tertiary rounded-lg transition-colors"
                    >
                        <XIcon size={18} />
                    </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Opción 1: Subida Tradicional */}
                    <button
                        type="button"
                        onClick={() => {
                            onClose();
                            onOpenUpload();
                        }}
                        className="flex flex-col text-left p-4 rounded-xl border-2 border-border/70 hover:border-primary/60 hover:bg-primary/5 transition-all group cursor-pointer"
                    >
                        <div className="w-10 h-10 rounded-xl bg-tertiary flex items-center justify-center text-heading group-hover:bg-primary/10 group-hover:text-primary transition-colors mb-3">
                            <DownloadIcon size={20} />
                        </div>
                        <h3 className="text-xs font-bold text-heading group-hover:text-primary transition-colors">
                            Subir Archivo o Enlace
                        </h3>
                        <p className="text-[11px] text-neutral mt-1 leading-relaxed">
                            Sube un archivo PDF, documento de Word, imagen, audio, video o enlace multimedia desde tu equipo.
                        </p>
                        <span className="text-[10px] font-bold text-primary mt-3 inline-flex items-center gap-1">
                            Seleccionar archivo
                        </span>
                    </button>

                    {/* Opción 2: Plantilla Prueba / Certamen */}
                    <button
                        type="button"
                        onClick={() => handleSelectTemplate('PRUEBA')}
                        className="flex flex-col text-left p-4 rounded-xl border-2 border-border/70 hover:border-primary/60 hover:bg-primary/5 transition-all group cursor-pointer"
                    >
                        <div className="w-10 h-10 rounded-xl bg-tertiary flex items-center justify-center text-heading group-hover:bg-primary/10 group-hover:text-primary transition-colors mb-3">
                            <FileTextIcon size={20} />
                        </div>
                        <h3 className="text-xs font-bold text-heading group-hover:text-primary transition-colors">
                            Plantilla de Prueba / Control
                        </h3>
                        <p className="text-[11px] text-neutral mt-1 leading-relaxed">
                            Certamen formal con membrete UTalca, recuadro de alumno, alternativas y desarrollo pautado.
                        </p>
                        <span className="text-[10px] font-bold text-primary mt-3 inline-flex items-center gap-1">
                            Crear con Plantilla
                        </span>
                    </button>

                    {/* Opción 3: Plantilla Rúbrica */}
                    <button
                        type="button"
                        onClick={() => handleSelectTemplate('RUBRICA')}
                        className="flex flex-col text-left p-4 rounded-xl border-2 border-border/70 hover:border-primary/60 hover:bg-primary/5 transition-all group cursor-pointer"
                    >
                        <div className="w-10 h-10 rounded-xl bg-tertiary flex items-center justify-center text-heading group-hover:bg-primary/10 group-hover:text-primary transition-colors mb-3">
                            <TableIcon size={20} />
                        </div>
                        <h3 className="text-xs font-bold text-heading group-hover:text-primary transition-colors">
                            Plantilla de Rúbrica
                        </h3>
                        <p className="text-[11px] text-neutral mt-1 leading-relaxed">
                            Matriz de evaluación con escala chilena 1.0 a 7.0, descriptores por celda y ponderación.
                        </p>
                        <span className="text-[10px] font-bold text-primary mt-3 inline-flex items-center gap-1">
                            Crear con Plantilla
                        </span>
                    </button>

                    {/* Opción 4: Plantilla Pauta de Cotejo */}
                    <button
                        type="button"
                        onClick={() => handleSelectTemplate('PAUTA_COTEJO')}
                        className="flex flex-col text-left p-4 rounded-xl border-2 border-border/70 hover:border-primary/60 hover:bg-primary/5 transition-all group cursor-pointer"
                    >
                        <div className="w-10 h-10 rounded-xl bg-tertiary flex items-center justify-center text-heading group-hover:bg-primary/10 group-hover:text-primary transition-colors mb-3">
                            <CheckSquareIcon size={20} />
                        </div>
                        <h3 className="text-xs font-bold text-heading group-hover:text-primary transition-colors">
                            Plantilla de Pauta
                        </h3>
                        <p className="text-[11px] text-neutral mt-1 leading-relaxed">
                            Lista de verificación binaria con puntajes por ítem, observaciones y firma evaluador.
                        </p>
                        <span className="text-[10px] font-bold text-primary mt-3 inline-flex items-center gap-1">
                            Crear con Plantilla
                        </span>
                    </button>
                </div>
            </div>
        </div>
    );
};
