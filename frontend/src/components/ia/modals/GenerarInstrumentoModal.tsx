import React, { useState, useEffect } from 'react';
import { Modal } from '@components/ui/Modal';
import {
    SparklesIcon,
    TableIcon,
    CheckSquareIcon,
    FileBadgeIcon,
    PDFIcon,
    InfoIcon,
    AlertCircleIcon,
    ArrowRightIcon,
} from '@components/icons/react/Icons';
import type { Archivo } from '@core/types/database.types';
import type { TipoInstrumentoGenerativo } from '@services/AiService';
import { AiGenerationManager } from '@services/AiGenerationManager';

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
    // Documentos evaluables que pueden servir como base para formular rúbricas o pautas (exclusivamente archivos tipo 'DOCUMENTO')
    const docFiles = files.filter(
        (f) => f.tipo_documento === 'DOCUMENTO' && !f.tipo_mime.includes('youtube') && !f.tipo_mime.includes('vimeo')
    );

    // Archivos de apoyo docente para fundamentación conceptual y RAG (exclusivamente 'APOYO', sin videos)
    const supportFiles = files.filter(
        (f) => f.tipo_documento === 'APOYO' && !f.tipo_mime.includes('youtube') && !f.tipo_mime.includes('vimeo')
    );

    const [tipoInstrumento, setTipoInstrumento] = useState<TipoInstrumentoGenerativo>('RUBRICA');
    const [selectedFileId, setSelectedFileId] = useState<string>(() => {
        if (preselectedDocId) return preselectedDocId;
        return docFiles.length > 0 ? docFiles[0].id : '';
    });
    const [selectedSupportIds, setSelectedSupportIds] = useState<string[]>([]);
    const [prompt, setPrompt] = useState('');
    const [localError, setLocalError] = useState<string | null>(null);

    const handleSelectAllSupport = () => {
        setSelectedSupportIds(supportFiles.map((f) => f.id));
    };

    const handleDeselectAllSupport = () => {
        setSelectedSupportIds([]);
    };

    const handleToggleSupportFile = (id: string) => {
        setSelectedSupportIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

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

        let nombreInstrumentoTitulo = 'Rúbrica Analítica';
        if (tipoInstrumento === 'PAUTA_COTEJO') {
            nombreInstrumentoTitulo = 'Pauta de Cotejo';
        } else if (tipoInstrumento === 'SOLUCIONARIO') {
            nombreInstrumentoTitulo = `Solucionario - ${evalTitle}`;
        }
        const baseJson = preselectedDocJson || selectedFile?.datos_plantilla || {
            titulo_documento: selectedFile?.nombre || evalTitle,
            tipo_documento: 'DOCUMENTO',
            bloques: [],
        };

        const selectedSupportFiles = supportFiles.filter((f) => selectedSupportIds.includes(f.id));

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
            selectedSupportFiles,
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
                    <div className="w-8 h-8 rounded-lg bg-secondary/60 text-primary flex items-center justify-center shrink-0">
                        <TableIcon size={18} />
                    </div>
                    <span>Generar Instrumento de Evaluación</span>
                </div>
            }
            subtitle={
                tipoInstrumento === 'SOLUCIONARIO'
                    ? 'El motor analizará las preguntas del documento base para redactar respuestas modelo y criterios de corrección.'
                    : 'El motor analizará las preguntas del documento base para formular criterios ponderados correlacionados.'
            }
        >
            <div className="space-y-5 p-6">
                {localError && (
                    <div className="flex items-center gap-2.5 p-3 rounded-xl bg-error-bg border border-error-border text-error text-xs">
                        <AlertCircleIcon size={16} className="shrink-0" />
                        <span>{localError}</span>
                    </div>
                )}

                {/* Paso 1: Tipo de Instrumento */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-heading mb-2.5">
                        1. Tipo de Instrumento
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <button
                            type="button"
                            onClick={() => setTipoInstrumento('RUBRICA')}
                            className={`flex items-start gap-3 p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                                tipoInstrumento === 'RUBRICA'
                                    ? 'border-primary ring-2 ring-primary/20 bg-tertiary/60'
                                    : 'border-border/80 hover:border-border hover:bg-tertiary/20'
                            }`}
                        >
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                tipoInstrumento === 'RUBRICA' ? 'bg-secondary text-primary' : 'bg-tertiary text-neutral'
                            }`}>
                                <TableIcon size={18} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className={`text-sm font-bold ${tipoInstrumento === 'RUBRICA' ? 'text-primary' : 'text-heading'}`}>
                                    Rúbrica Analítica
                                </div>
                                <div className="text-micro text-neutral mt-0.5 leading-relaxed">
                                    Escala UTalca de 5 niveles (1.0 a 7.0) con criterios ponderados al 100%.
                                </div>
                            </div>
                        </button>

                        <button
                            type="button"
                            onClick={() => setTipoInstrumento('PAUTA_COTEJO')}
                            className={`flex items-start gap-3 p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                                tipoInstrumento === 'PAUTA_COTEJO'
                                    ? 'border-primary ring-2 ring-primary/20 bg-tertiary/60'
                                    : 'border-border/80 hover:border-border hover:bg-tertiary/20'
                            }`}
                        >
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                tipoInstrumento === 'PAUTA_COTEJO' ? 'bg-secondary text-primary' : 'bg-tertiary text-neutral'
                            }`}>
                                <CheckSquareIcon size={18} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className={`text-sm font-bold ${tipoInstrumento === 'PAUTA_COTEJO' ? 'text-primary' : 'text-heading'}`}>
                                    Pauta / Lista de Cotejo
                                </div>
                                <div className="text-micro text-neutral mt-0.5 leading-relaxed">
                                    Lista de verificación de cumplimiento con indicadores observables y puntajes.
                                </div>
                            </div>
                        </button>

                        <button
                            type="button"
                            onClick={() => setTipoInstrumento('SOLUCIONARIO')}
                            className={`flex items-start gap-3 p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                                tipoInstrumento === 'SOLUCIONARIO'
                                    ? 'border-primary ring-2 ring-primary/20 bg-tertiary/60'
                                    : 'border-border/80 hover:border-border hover:bg-tertiary/20'
                            }`}
                        >
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                tipoInstrumento === 'SOLUCIONARIO' ? 'bg-secondary text-primary' : 'bg-tertiary text-neutral'
                            }`}>
                                <FileBadgeIcon size={18} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className={`text-sm font-bold ${tipoInstrumento === 'SOLUCIONARIO' ? 'text-primary' : 'text-heading'}`}>
                                    Solucionario Oficial
                                </div>
                                <div className="text-micro text-neutral mt-0.5 leading-relaxed">
                                    Respuestas canónicas, justificación de alternativas y criterios de corrección.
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
                    <p className="text-micro text-neutral mb-2">
                        Selecciona el documento previo sobre el cual la IA formulará y correlacionará los criterios de corrección.
                    </p>

                    {docFiles.length === 0 ? (
                        <div className="p-4 rounded-xl bg-warning-bg border border-warning-border text-warning text-xs flex items-start gap-3">
                            <AlertCircleIcon size={18} className="text-warning shrink-0 mt-0.5" />
                            <div>
                                <p className="font-bold">No hay documentos de evaluación disponibles</p>
                                <p className="text-micro mt-0.5 text-warning/90">
                                    Para generar una rúbrica o pauta correlacionada, primero debes tener una prueba o guía de evaluación en esta sección.
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="relative">
                            <select
                                value={selectedFileId}
                                onChange={(e) => setSelectedFileId(e.target.value)}
                                className="w-full appearance-none rounded-xl border-2 border-border/80 focus:border-primary focus:ring-2 focus:ring-primary/20 bg-surface p-3 pr-10 text-xs font-semibold text-heading outline-none cursor-pointer"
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

                {/* Paso Opcional: Material de Apoyo y Contexto Docente (RAG) */}
                {supportFiles.length > 0 && (
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <div>
                                <label className="text-xs font-bold uppercase tracking-wider text-heading">
                                    3. Material de Apoyo y Contexto Docente (Opcional)
                                </label>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleSelectAllSupport}
                                    className="text-micro font-semibold text-primary hover:underline cursor-pointer"
                                >
                                    Seleccionar todos
                                </button>
                                <span className="text-neutral/30 text-xs">|</span>
                                <button
                                    type="button"
                                    onClick={handleDeselectAllSupport}
                                    className="text-micro font-semibold text-neutral hover:text-heading hover:underline cursor-pointer"
                                >
                                    Deseleccionar
                                </button>
                            </div>
                        </div>

                        <p className="text-micro text-neutral mb-2 leading-relaxed">
                            Selecciona las diapositivas, apuntes o guías de apoyo de la asignatura para que las respuestas y criterios del solucionario utilicen la misma terminología, teoremas y métodos enseñados en clases. Si no seleccionas ninguno, el modelo responderá basándose en su conocimiento general.
                        </p>

                        <div className="border border-border/80 rounded-xl divide-y divide-border/60 max-h-44 overflow-y-auto bg-tertiary/20">
                            {supportFiles.map((f) => {
                                const isChecked = selectedSupportIds.includes(f.id);
                                return (
                                    <label
                                        key={f.id}
                                        className={`flex items-center justify-between p-2.5 hover:bg-tertiary/60 cursor-pointer transition-colors ${
                                            isChecked ? 'bg-primary/5' : ''
                                        }`}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => handleToggleSupportFile(f.id)}
                                                className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer shrink-0"
                                            />
                                            <div className="p-1.5 bg-secondary/50 text-primary rounded-lg shrink-0">
                                                <PDFIcon size={14} />
                                            </div>
                                            <span className="text-xs font-medium text-heading truncate" title={f.nombre}>
                                                {f.nombre}
                                            </span>
                                        </div>

                                        <div className="shrink-0">
                                            {f.estado_indexacion === 'SUCCESS' ? (
                                                <span className="text-micro font-semibold px-2 py-0.5 rounded-md bg-success-bg text-success border border-success-border">
                                                    Indexado
                                                </span>
                                            ) : f.estado_indexacion === 'PROCESSING' ? (
                                                <span className="text-micro font-semibold px-2 py-0.5 rounded-md bg-warning-bg text-warning border border-warning-border">
                                                    Indexando
                                                </span>
                                            ) : (
                                                <span className="text-micro font-medium px-2 py-0.5 rounded-md bg-tertiary text-neutral border border-border/60">
                                                    Pendiente
                                                </span>
                                            )}
                                        </div>
                                    </label>
                                );
                            })}
                        </div>

                        <div className="mt-1.5 flex items-center justify-between text-micro text-neutral px-1">
                            <span>
                                {selectedSupportIds.length} documento{selectedSupportIds.length === 1 ? '' : 's'} de apoyo seleccionado{selectedSupportIds.length === 1 ? '' : 's'}
                            </span>
                            {selectedSupportIds.length === 0 && (
                                <span className="text-neutral/70 italic">
                                    (Modo autónomo general sin material complementario)
                                </span>
                            )}
                        </div>
                    </div>
                )}

                {/* Paso Instrucciones o Énfasis de Corrección */}
                <div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                        <label className="text-xs font-bold uppercase tracking-wider text-heading">
                            {supportFiles.length > 0 ? '4' : '3'}. Énfasis Pedagógico y Criterios de Corrección (Opcional)
                        </label>
                        <span className="text-micro text-neutral/80">
                            Ponderaciones, criterios clave y descriptores
                        </span>
                    </div>
                    <p className="text-micro text-neutral/70 mb-2">
                        Define directrices cualitativas para los descriptores de desempeño, énfasis pedagógico en criterios clave o requisitos formativos que el instrumento deba priorizar al evaluar el documento base.
                    </p>
                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder={
                            tipoInstrumento === 'SOLUCIONARIO'
                                ? 'Ej: Resolver las preguntas de selección múltiple justificando la alternativa correcta, detallar el paso a paso en el desarrollo del ejercicio 3 y dar pautas de puntaje parcial.'
                                : 'Ej: Ponderar con mayor peso el análisis crítico, la justificación técnica de soluciones y el rigor conceptual; definir descriptores claros para niveles en desarrollo y competente...'
                        }
                        rows={3}
                        className="w-full bg-surface rounded-xl border-2 border-border/80 focus:border-primary focus:ring-2 focus:ring-primary/20 p-3 text-xs text-heading placeholder:text-placeholder transition-all outline-none resize-y"
                    />
                    {tipoInstrumento === 'SOLUCIONARIO' && (
                        <div className="mt-2 p-2.5 rounded-xl bg-tertiary border border-border/60 text-micro text-neutral flex items-center gap-2">
                            <InfoIcon size={14} className="text-primary shrink-0" />
                            <span>Diseñado para preguntas concretas. Proyectos extensos se delimitan a funciones clave.</span>
                        </div>
                    )}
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
                        className="btn btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-102"
                    >
                        <SparklesIcon size={15} />
                        <span>Generar {tipoInstrumento === 'RUBRICA' ? 'Rúbrica' : tipoInstrumento === 'SOLUCIONARIO' ? 'Solucionario' : 'Pauta de Cotejo'}</span>
                        <ArrowRightIcon size={13} />
                    </button>
                </div>
            </div>
        </Modal>
    );
};
