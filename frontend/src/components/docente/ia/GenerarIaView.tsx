import React, { useState, useEffect } from 'react';
import {
    SparklesIcon,
    TableIcon,
    ArrowRightIcon,
} from '../../icons/react/Icons';
import type { Archivo } from '../../../types/database.types';
import { FileService } from '../../../services/FileService';
import { GenerarDocumentoModal } from './modals/GenerarDocumentoModal';
import { GenerarInstrumentoModal } from './modals/GenerarInstrumentoModal';

interface GenerarIaViewProps {
    courseId: string;
    evalId: string;
    evalTitle: string;
    files: Archivo[];
    courseName?: string;
    courseCode?: string;
    coursePeriod?: string;
}

export const GenerarIaView: React.FC<GenerarIaViewProps> = ({
    courseId,
    evalId,
    evalTitle,
    files = [],
    courseName,
    courseCode,
    coursePeriod,
}) => {
    const [isDocModalOpen, setIsDocModalOpen] = useState(false);
    const [isInstModalOpen, setIsInstModalOpen] = useState(false);
    const [currentFiles, setCurrentFiles] = useState<Archivo[]>(files);

    useEffect(() => {
        setCurrentFiles(files);
    }, [files]);

    useEffect(() => {
        if (!evalId) return;

        let isMounted = true;
        FileService.getFilesByEvaluation(evalId)
            .then((fetched) => {
                if (isMounted && fetched) {
                    setCurrentFiles(fetched);
                }
            })
            .catch((err) => {
                console.error('[GenerarIaView] Error al cargar archivos en cliente:', err);
            });

        const handleRefresh = async () => {
            try {
                const refreshed = await FileService.getFilesByEvaluation(evalId);
                if (isMounted) setCurrentFiles(refreshed);
            } catch (err) {
                console.error('[GenerarIaView] Error al refrescar archivos:', err);
            }
        };

        window.addEventListener('smarteval:refresh-files', handleRefresh);
        return () => {
            isMounted = false;
            window.removeEventListener('smarteval:refresh-files', handleRefresh);
        };
    }, [evalId]);

    return (
        <div className="flex flex-col gap-6 max-w-5xl">
            {/* Encabezado */}
            <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">
                    Generar Material con IA
                </h1>
                <p className="text-sm text-neutral mt-1">
                    Crea borradores pedagógicos de evaluaciones e instrumentos respaldados por modelos de lenguaje y el contexto de tus documentos.
                </p>
            </div>

            {/* Opciones Principales de Generación (2 Grupos) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Opción 1: Generar Documento de Evaluación */}
                <div className="group relative flex flex-col justify-between bg-white rounded-2xl border-2 border-border/80 hover:border-primary/60 hover:shadow-lg transition-all duration-200 p-6 pb-5">
                    <div className="space-y-4">
                        <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors duration-200 shadow-xs">
                            <SparklesIcon size={24} />
                        </div>

                        <div>
                            <h2 className="text-lg font-bold text-heading group-hover:text-primary transition-colors">
                                Generar Documento de Evaluación
                            </h2>
                            <p className="text-xs font-semibold text-primary/80 mt-0.5">
                                Pruebas, Proyectos, y Laboratorios
                            </p>
                            <p className="text-xs text-neutral mt-2 leading-relaxed">
                                Diseña evaluaciones estructuradas a partir de tus documentos y apuntes, con preguntas de desarrollo, casos prácticos o alternativas equilibradas pedagógicamente.
                            </p>
                        </div>
                    </div>

                    <div className="pt-4 mt-6 border-t border-border/60 flex items-center justify-end">
                        <button
                            type="button"
                            onClick={() => setIsDocModalOpen(true)}
                            className="btn btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs shadow-xs cursor-pointer group-hover:scale-102 transition-transform"
                        >
                            <span>Configurar Evaluación</span>
                            <ArrowRightIcon size={14} />
                        </button>
                    </div>
                </div>

                {/* Opción 2: Generar Instrumento Pedagógico */}
                <div className="group relative flex flex-col justify-between bg-white rounded-2xl border-2 border-border/80 hover:border-indigo-500/60 hover:shadow-lg transition-all duration-200 p-6 pb-5">
                    <div className="space-y-4">
                        <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors duration-200 shadow-xs">
                            <TableIcon size={24} />
                        </div>

                        <div>
                            <h2 className="text-lg font-bold text-heading group-hover:text-indigo-600 transition-colors">
                                Generar Instrumento de Evaluación
                            </h2>
                            <p className="text-xs font-semibold text-indigo-600/80 mt-0.5">
                                Rúbricas y Pautas de Cotejo
                            </p>
                            <p className="text-xs text-neutral mt-2 leading-relaxed">
                                Crea matrices de evaluación analíticas o listas de cotejo objetivas, correlacionadas automáticamente con los criterios y preguntas de tus evaluaciones.
                            </p>
                        </div>
                    </div>

                    <div className="pt-4 mt-6 border-t border-border/60 flex items-center justify-end">
                        <button
                            type="button"
                            onClick={() => setIsInstModalOpen(true)}
                            className="btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs shadow-xs cursor-pointer bg-indigo-600 text-white hover:bg-indigo-700 border border-indigo-600 hover:border-indigo-700 group-hover:scale-102 transition-transform"
                        >
                            <span>Configurar Instrumento</span>
                            <ArrowRightIcon size={14} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Modales de Configuración Generativa */}
            <GenerarDocumentoModal
                isOpen={isDocModalOpen}
                onClose={() => setIsDocModalOpen(false)}
                courseId={courseId}
                evalId={evalId}
                evalTitle={evalTitle}
                files={currentFiles}
                courseName={courseName}
                courseCode={courseCode}
                coursePeriod={coursePeriod}
            />

            <GenerarInstrumentoModal
                isOpen={isInstModalOpen}
                onClose={() => setIsInstModalOpen(false)}
                courseId={courseId}
                evalId={evalId}
                evalTitle={evalTitle}
                files={currentFiles}
                courseName={courseName}
                courseCode={courseCode}
                coursePeriod={coursePeriod}
            />
        </div>
    );
};
