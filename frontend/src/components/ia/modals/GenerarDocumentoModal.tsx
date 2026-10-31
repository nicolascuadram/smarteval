import React, { useState, useEffect } from 'react';
import { Modal } from '@components/ui/Modal';
import {
    SparklesIcon,
    FileTextIcon,
    FileCodeIcon,
    TableIcon,
    CheckSquareIcon,
    PDFIcon,
    AlertCircleIcon,
    ArrowRightIcon,
} from '@components/icons/react/Icons';
import type { Archivo } from '@core/types/database.types';
import type { TipoEvaluacionGenerativa } from '@services/AiService';
import { AiGenerationManager } from '@services/AiGenerationManager';

interface GenerarDocumentoModalProps {
    isOpen: boolean;
    onClose: () => void;
    courseId: string;
    evalId: string;
    evalTitle: string;
    files: Archivo[];
    courseName?: string;
    courseCode?: string;
    coursePeriod?: string;
    onSuccess?: (archivo: Archivo) => void;
}

const TIPOS_EVALUACION: Array<{
    tipo: TipoEvaluacionGenerativa;
    titulo: string;
    subtitulo: string;
    icono: React.FC<{ size?: number; className?: string }>;
    colorClasses: {
        borderActive: string;
        bgActive: string;
        textActive: string;
        iconBg: string;
    };
    placeholder: string;
}> = [
    {
        tipo: 'PRUEBA',
        titulo: 'Prueba / Control',
        subtitulo: 'Certamen formal con preguntas de desarrollo, casos o alternativas.',
        icono: FileTextIcon,
        colorClasses: {
            borderActive: 'border-primary ring-2 ring-primary/20',
            bgActive: 'bg-tertiary/60',
            textActive: 'text-primary',
            iconBg: 'bg-secondary text-primary',
        },
        placeholder: 'Ej: Enfocar en análisis de algoritmos, complejidad asintótica y comparación de estructuras de datos no lineales (árboles binarios y grafos), basándose en los contenidos de la Unidad 2...',
    },
    {
        tipo: 'PROYECTO',
        titulo: 'Proyecto Práctico',
        subtitulo: 'Desafío integrador en fases con hitos de entrega y especificaciones.',
        icono: FileCodeIcon,
        colorClasses: {
            borderActive: 'border-primary ring-2 ring-primary/20',
            bgActive: 'bg-tertiary/60',
            textActive: 'text-primary',
            iconBg: 'bg-secondary text-primary',
        },
        placeholder: 'Ej: Caso de estudio centrado en el diseño e implementación de una API RESTful con arquitectura limpia, enfatizando modularidad, patrones de diseño y persistencia relacional...',
    },
    {
        tipo: 'LABORATORIO',
        titulo: 'Guía de Laboratorio',
        subtitulo: 'Práctica experimental con procedimiento guiado y preguntas de informe.',
        icono: TableIcon,
        colorClasses: {
            borderActive: 'border-primary ring-2 ring-primary/20',
            bgActive: 'bg-tertiary/60',
            textActive: 'text-heading',
            iconBg: 'bg-tertiary text-heading border border-border',
        },
        placeholder: 'Ej: Experimento guiado para medir y contrastar empíricamente los tiempos de ejecución y consumo de memoria de diversos algoritmos de ordenamiento bajo distintos volúmenes de datos...',
    },
    {
        tipo: 'TAREA',
        titulo: 'Tarea / Taller',
        subtitulo: 'Consignas y ejercicios aplicados de resolución autónoma.',
        icono: CheckSquareIcon,
        colorClasses: {
            borderActive: 'border-primary ring-2 ring-primary/20',
            bgActive: 'bg-tertiary/60',
            textActive: 'text-heading',
            iconBg: 'bg-tertiary text-heading border border-border',
        },
        placeholder: 'Ej: Ejercicios aplicados sobre optimización combinatoria y formulación de soluciones mediante programación dinámica y algoritmos voraces, con análisis de casos límite...',
    },
];

export const GenerarDocumentoModal: React.FC<GenerarDocumentoModalProps> = ({
    isOpen,
    onClose,
    courseId,
    evalId,
    evalTitle,
    files = [],
    courseName,
    courseCode,
    coursePeriod,
    onSuccess,
}) => {
    const [tipoSeleccionado, setTipoSeleccionado] = useState<TipoEvaluacionGenerativa>('PRUEBA');
    const [prompt, setPrompt] = useState('');
    const [localError, setLocalError] = useState<string | null>(null);

    // Documentos evaluables que pueden utilizarse como contexto documental (excluyendo enlaces multimedia externos)
    const evaluableFiles = files.filter(
        (f) => !f.tipo_mime.includes('youtube') && !f.tipo_mime.includes('vimeo')
    );

    const [selectedFileIds, setSelectedFileIds] = useState<string[]>(() =>
        evaluableFiles.map((f) => f.id)
    );

    useEffect(() => {
        if (isOpen) {
            setSelectedFileIds(evaluableFiles.map((f) => f.id));
        }
    }, [isOpen, files]);

    const configActual = TIPOS_EVALUACION.find((t) => t.tipo === tipoSeleccionado) || TIPOS_EVALUACION[0];

    const handleToggleFile = (id: string) => {
        setSelectedFileIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const handleSelectAll = () => {
        setSelectedFileIds(evaluableFiles.map((f) => f.id));
    };

    const handleDeselectAll = () => {
        setSelectedFileIds([]);
    };

    const handleStartGeneration = () => {
        setLocalError(null);

        const selectedFiles = files.filter((f) => selectedFileIds.includes(f.id));

        AiGenerationManager.launchEvaluation({
            courseId,
            evalId,
            evalTitle,
            tipo: tipoSeleccionado,
            tituloTipo: configActual.titulo,
            prompt,
            courseName,
            courseCode,
            coursePeriod,
            selectedFiles,
            hasContextFiles: selectedFiles.length > 0,
            existingFiles: files,
            onSuccess,
        });

        onClose();
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            maxWidth="3xl"
            title={
                <div className="flex items-center gap-2.5 text-heading font-bold text-lg">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <SparklesIcon size={18} />
                    </div>
                    <span>Generar Documento de Evaluación</span>
                </div>
            }
            subtitle="El motor estructurará la evaluación en base a tus requerimientos pedagógicos y el material de cátedra."
        >
            <div className="space-y-5 p-6">
                {localError && (
                    <div className="flex items-center gap-2.5 p-3 rounded-xl bg-error-bg border border-error-border text-error text-xs">
                        <AlertCircleIcon size={16} className="shrink-0" />
                        <span>{localError}</span>
                    </div>
                )}

                {/* Paso 1: Tipo de Evaluación */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-heading mb-2.5">
                        1. Tipo de Evaluación
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {TIPOS_EVALUACION.map((item) => {
                            const IconComponent = item.icono;
                            const isSelected = tipoSeleccionado === item.tipo;
                            return (
                                <button
                                    key={item.tipo}
                                    type="button"
                                    onClick={() => setTipoSeleccionado(item.tipo)}
                                    className={`flex items-start gap-3 p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                                        isSelected
                                            ? `${item.colorClasses.borderActive} ${item.colorClasses.bgActive}`
                                            : 'border-border/80 hover:border-border hover:bg-tertiary/20'
                                    }`}
                                >
                                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                        isSelected ? item.colorClasses.iconBg : 'bg-tertiary text-neutral'
                                    }`}>
                                        <IconComponent size={18} />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className={`text-sm font-bold ${isSelected ? item.colorClasses.textActive : 'text-heading'}`}>
                                            {item.titulo}
                                        </div>
                                        <div className="text-micro text-neutral mt-0.5 leading-relaxed">
                                            {item.subtitulo}
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Paso 2: Selección de Documentos de Contexto */}
                <div>
                    <div className="flex items-center justify-between mb-2">
                        <div>
                            <label className="text-xs font-bold uppercase tracking-wider text-heading">
                                2. Documentos de Contexto
                            </label>
                            <p className="text-micro text-neutral mt-0.5">
                                Selecciona los documentos que la IA utilizará como referencia conceptual.
                            </p>
                        </div>
                        {evaluableFiles.length > 0 && (
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleSelectAll}
                                    className="text-micro font-semibold text-primary hover:underline cursor-pointer"
                                >
                                    Seleccionar todos
                                </button>
                                <span className="text-neutral/30 text-xs">|</span>
                                <button
                                    type="button"
                                    onClick={handleDeselectAll}
                                    className="text-micro font-semibold text-neutral hover:text-heading hover:underline cursor-pointer"
                                >
                                    Deseleccionar todos
                                </button>
                            </div>
                        )}
                    </div>

                    {evaluableFiles.length > 0 ? (
                        <div className="border border-border/80 rounded-xl divide-y divide-border/60 max-h-48 overflow-y-auto bg-tertiary/20">
                            {evaluableFiles.map((f) => {
                                const isChecked = selectedFileIds.includes(f.id);
                                return (
                                    <label
                                        key={f.id}
                                        className={`flex items-center justify-between p-2.5 hover:bg-tertiary/60 cursor-pointer transition-colors ${
                                            isChecked ? 'bg-primary/5' : ''
                                        }`}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => handleToggleFile(f.id)}
                                                className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer shrink-0"
                                            />
                                            <div className="p-1.5 bg-secondary/50 text-primary rounded-lg shrink-0">
                                                <PDFIcon size={14} />
                                            </div>
                                            <span className="text-xs font-medium text-heading truncate" title={f.nombre}>
                                                {f.nombre}
                                            </span>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="p-3.5 rounded-xl bg-tertiary/40 border border-border/70 text-xs text-neutral">
                            No hay documentos disponibles en esta evaluación. La IA generará el contenido basándose en directrices curriculares generales.
                        </div>
                    )}

                    {evaluableFiles.length > 0 && (
                        <div className="mt-1.5 flex items-center justify-between text-micro text-neutral px-1">
                            <span>
                                {selectedFileIds.length} documento{selectedFileIds.length === 1 ? '' : 's'} seleccionado{selectedFileIds.length === 1 ? '' : 's'} como contexto
                            </span>
                            {selectedFileIds.length === 0 && (
                                <span className="text-warning font-medium">
                                    (Se generará sin documentos de contexto)
                                </span>
                            )}
                        </div>
                    )}
                </div>

                {/* Paso 3: Enfoque Temático e Instrucciones Conceptuales */}
                <div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                        <label className="text-xs font-bold uppercase tracking-wider text-heading">
                            3. Enfoque Temático e Instrucciones Conceptuales
                        </label>
                        <span className="text-micro text-neutral/80">
                            Temas, conceptos clave y contexto pedagógico
                        </span>
                    </div>
                    <p className="text-micro text-neutral/70 mb-2">
                        Indica los conceptos específicos, unidades temáticas o el caso de estudio que deseas evaluar. El motor de IA estructurará las preguntas y secciones a partir de tu material de cátedra.
                    </p>

                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder={configActual.placeholder}
                        rows={4}
                        className="w-full bg-surface rounded-xl border-2 border-border/80 focus:border-primary focus:ring-2 focus:ring-primary/20 p-3 text-xs text-heading placeholder:text-placeholder transition-all outline-none resize-y"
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
                        onClick={handleStartGeneration}
                        className="btn btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold shadow-xs cursor-pointer hover:scale-102 transition-transform"
                    >
                        <SparklesIcon size={15} />
                        <span>Generar {configActual.titulo}</span>
                        <ArrowRightIcon size={13} />
                    </button>
                </div>
            </div>
        </Modal>
    );
};
