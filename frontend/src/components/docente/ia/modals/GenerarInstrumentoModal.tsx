import React, { useState, useEffect } from 'react';
import { Modal } from '../../../ui/Modal';
import {
    SparklesIcon,
    TableIcon,
    CheckSquareIcon,
    AlertCircleIcon,
    ArrowRightIcon,
} from '../../../icons/react/Icons';
import type { Archivo } from '../../../../types/database.types';
import type { TipoInstrumentoGenerativo } from '../../../../services/AiService';
import { AiGenerationManager } from '../../../../services/AiGenerationManager';

interface GenerarInstrumentoModalProps {
    isOpen: boolean;
    onClose: () => void;
    courseId: string;
    evalId: string;
    evalTitle: string;
    files: Archivo[];
    courseName?: string;
    courseCode?: string;
    coursePeriod?: string;
    preselectedDocId?: string;
    preselectedDocJson?: Record<string, any>;
    onSuccess?: (archivo: Archivo) => void;
}

export const GenerarInstrumentoModal: React.FC<GenerarInstrumentoModalProps> = ({
    isOpen,
    onClose,
    courseId,
    evalId,
    evalTitle,
    files = [],
    courseName,
    courseCode,
    coursePeriod,
    preselectedDocId,
    preselectedDocJson,
    onSuccess,
}) => {
    // Documentos evaluables que pueden servir como base para formular rúbricas o pautas (excluyendo otros instrumentos y videos)
    const docFiles = files.filter(
        (f) => f.tipo_documento !== 'INSTRUMENTO' && !f.tipo_mime.includes('youtube') && !f.tipo_mime.includes('vimeo')
    );

    const [tipoInstrumento, setTipoInstrumento] = useState<TipoInstrumentoGenerativo>('RUBRICA');
    const [selectedFileId, setSelectedFileId] = useState<string>(() => {
        if (preselectedDocId) return preselectedDocId;
        return docFiles.length > 0 ? docFiles[0].id : '';
    });
    const [prompt, setPrompt] = useState('');
    const [localError, setLocalError] = useState<string | null>(null);

    // Actualizar documento seleccionado si cambia la lista o preselección
    useEffect(() => {
        if (preselectedDocId) {
            setSelectedFileId(preselectedDocId);
        } else if ((!selectedFileId || !docFiles.some((f) => f.id === selectedFileId)) && docFiles.length > 0) {
            setSelectedFileId(docFiles[0].id);
        }
    }, [preselectedDocId, docFiles, selectedFileId]);

    const selectedFile = docFiles.find((f) => f.id === selectedFileId);

    const handleStartGeneration = () => {
        if (!selectedFile && !preselectedDocJson) {
            setLocalError('Debes seleccionar un documento de evaluación base.');
            return;
        }

        setLocalError(null);

        const nombreInstrumentoTitulo = tipoInstrumento === 'RUBRICA' ? 'Rúbrica Analítica' : 'Pauta de Cotejo';
        const baseJson = preselectedDocJson || selectedFile?.datos_plantilla || {
            titulo_documento: selectedFile?.nombre || evalTitle,
            tipo_documento: 'DOCUMENTO',
            bloques: [],
        };

        AiGenerationManager.launchInstrument({
            courseId,
            evalId,
            evalTitle,
            tipo: tipoInstrumento,
            tituloInstrumento: nombreInstrumentoTitulo,
            prompt,
            baseJson,
            baseDocName: selectedFile?.nombre,
            baseFileId: selectedFile?.id,
            courseName,
            courseCode,
            coursePeriod,
            existingFiles: files,
            onSuccess,
        });

        onClose();
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            maxWidth="2xl"
            title={
                <div className="flex items-center gap-2.5 text-heading font-bold text-lg">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <TableIcon size={18} />
                    </div>
                    <span>Generar Instrumento de Evaluación</span>
                </div>
            }
            subtitle="El motor analizará las preguntas del documento base para formular criterios ponderados correlacionados."
        >
            <div className="space-y-5 p-6">
                {localError && (
                    <div className="flex items-center gap-2.5 p-3 rounded-xl bg-error/10 border border-error/20 text-error text-xs">
                        <AlertCircleIcon size={16} className="shrink-0" />
                        <span>{localError}</span>
                    </div>
                )}

                {/* Paso 1: Tipo de Instrumento */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-heading mb-2.5">
                        1. Tipo de Instrumento
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => setTipoInstrumento('RUBRICA')}
                            className={`flex items-start gap-3 p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                                tipoInstrumento === 'RUBRICA'
                                    ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/40'
                                    : 'border-border/80 hover:border-border hover:bg-tertiary/20'
                            }`}
                        >
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                tipoInstrumento === 'RUBRICA' ? 'bg-indigo-100 text-indigo-700' : 'bg-tertiary text-neutral'
                            }`}>
                                <TableIcon size={18} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className={`text-sm font-bold ${tipoInstrumento === 'RUBRICA' ? 'text-indigo-700' : 'text-heading'}`}>
                                    Rúbrica Analítica
                                </div>
                                <div className="text-[11px] text-neutral mt-0.5 leading-relaxed">
                                    Escala UTalca de 5 niveles (1.0 a 7.0) con criterios ponderados al 100%.
                                </div>
                            </div>
                        </button>

                        <button
                            type="button"
                            onClick={() => setTipoInstrumento('PAUTA_COTEJO')}
                            className={`flex items-start gap-3 p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                                tipoInstrumento === 'PAUTA_COTEJO'
                                    ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/40'
                                    : 'border-border/80 hover:border-border hover:bg-tertiary/20'
                            }`}
                        >
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                tipoInstrumento === 'PAUTA_COTEJO' ? 'bg-emerald-100 text-emerald-700' : 'bg-tertiary text-neutral'
                            }`}>
                                <CheckSquareIcon size={18} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className={`text-sm font-bold ${tipoInstrumento === 'PAUTA_COTEJO' ? 'text-emerald-700' : 'text-heading'}`}>
                                    Pauta / Lista de Cotejo
                                </div>
                                <div className="text-[11px] text-neutral mt-0.5 leading-relaxed">
                                    Lista de verificación de cumplimiento con indicadores observables y puntajes.
                                </div>
                            </div>
                        </button>
                    </div>
                </div>

                {/* Paso 2: Selección del Documento Base */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-heading mb-1.5">
                        2. Documento de Evaluación Base
                    </label>
                    <p className="text-[11px] text-neutral mb-2">
                        Selecciona el documento previo sobre el cual la IA formulará y correlacionará los criterios de corrección.
                    </p>

                    {docFiles.length === 0 ? (
                        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-3">
                            <AlertCircleIcon size={18} className="text-amber-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-bold">No hay documentos de evaluación disponibles</p>
                                <p className="text-[11px] mt-0.5 text-amber-700">
                                    Para generar una rúbrica o pauta correlacionada, primero debes tener una prueba o guía de evaluación en esta sección.
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="relative">
                            <select
                                value={selectedFileId}
                                onChange={(e) => setSelectedFileId(e.target.value)}
                                className="w-full appearance-none rounded-xl border-2 border-border/80 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 bg-white p-3 pr-10 text-xs font-semibold text-heading outline-none cursor-pointer"
                            >
                                {docFiles.map((f) => (
                                    <option key={f.id} value={f.id}>
                                        {f.nombre} ({f.origen === 'IA' ? 'Generado con IA' : f.origen === 'PLANTILLA' ? 'Plantilla' : 'Subido'})
                                    </option>
                                ))}
                            </select>
                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-neutral">
                                <ArrowRightIcon size={14} className="rotate-90" />
                            </div>
                        </div>
                    )}
                </div>

                {/* Paso 3: Instrucciones o Enfoques Específicos */}
                <div>
                    <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold uppercase tracking-wider text-heading">
                            3. Instrucciones o Énfasis de Corrección (Opcional)
                        </label>
                    </div>
                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="Ej: Dar mayor ponderación al análisis crítico y modularidad de código; incluir descriptores detallados para niveles intermedios..."
                        rows={3}
                        className="w-full rounded-xl border-2 border-border/80 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 p-3 text-xs text-heading placeholder:text-neutral/50 transition-all outline-none resize-y"
                    />
                </div>

                {/* Footer de Acciones */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-border/60">
                    <button
                        type="button"
                        onClick={onClose}
                        className="btn btn-secondary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        disabled={docFiles.length === 0}
                        onClick={handleStartGeneration}
                        className="btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold shadow-xs cursor-pointer bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-102"
                    >
                        <SparklesIcon size={15} />
                        <span>Generar {tipoInstrumento === 'RUBRICA' ? 'Rúbrica' : 'Pauta de Cotejo'}</span>
                        <ArrowRightIcon size={13} />
                    </button>
                </div>
            </div>
        </Modal>
    );
};
