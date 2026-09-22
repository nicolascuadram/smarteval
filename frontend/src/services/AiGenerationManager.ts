import { AiService, type TipoEvaluacionGenerativa, type TipoInstrumentoGenerativo } from './AiService';
import { TemplateService } from './TemplateService';
import { loadUserProfile } from '../stores/authStore';
import { feedback } from '../utils/feedback';
import {
    startAiGeneration,
    updateAiGenerationProgress,
    completeAiGeneration,
    failAiGeneration,
} from '../stores/aiGenerationStore';
import type { Archivo } from '../types/database.types';

export interface LaunchEvaluationParams {
    courseId: string;
    evalId: string;
    evalTitle: string;
    tipo: TipoEvaluacionGenerativa;
    tituloTipo: string;
    prompt: string;
    courseName?: string;
    courseCode?: string;
    coursePeriod?: string;
    hasContextFiles?: boolean;
    onSuccess?: (archivo: Archivo) => void;
}

export interface LaunchInstrumentParams {
    courseId: string;
    evalId: string;
    evalTitle: string;
    tipo: TipoInstrumentoGenerativo;
    tituloInstrumento: string;
    prompt: string;
    baseJson: Record<string, any>;
    baseDocName?: string;
    courseName?: string;
    courseCode?: string;
    coursePeriod?: string;
    onSuccess?: (archivo: Archivo) => void;
}

export class AiGenerationManager {
    /**
     * Orquesta la generación asíncrona de un documento de evaluación (Prueba, Laboratorio, Tarea, Proyecto).
     * No bloquea la UI y persiste entre cambios de página.
     */
    static launchEvaluation(params: LaunchEvaluationParams): string {
        const jobId = startAiGeneration({
            tipoRecurso: 'DOCUMENTO',
            tipoEspecifico: params.tipo,
            tituloDocumento: `${params.tituloTipo} - ${params.evalTitle}`,
            courseId: params.courseId,
            evalId: params.evalId,
        });

        feedback.info(
            'Generación iniciada',
            `El asistente IA está estructurando tu ${params.tituloTipo.toLowerCase()} en segundo plano.`
        );

        // Tarea asíncrona independiente en segundo plano
        (async () => {
            try {
                const user = await loadUserProfile();
                if (!user) {
                    throw new Error('Debes iniciar sesión para generar documentos.');
                }

                updateAiGenerationProgress(
                    jobId,
                    1,
                    params.hasContextFiles
                        ? 'Consultando material bibliográfico con RAG y pgvector...'
                        : 'Recuperando contexto curricular y pedagógico...'
                );

                const res = await AiService.generateEvaluation({
                    ref_evaluacion: params.evalId,
                    tipo_evaluacion: params.tipo,
                    instrucciones: params.prompt.trim(),
                    contexto_adicional: {
                        titulo_evaluacion: params.evalTitle,
                        nombre_curso: params.courseName,
                        codigo_curso: params.courseCode,
                        periodo: params.coursePeriod,
                    },
                });

                if (!res.success || !res.data) {
                    throw new Error(res.error || 'El modelo no devolvió una estructura de documento válida.');
                }

                updateAiGenerationProgress(jobId, 2, 'Ensamblando bloques institucionales y compilando PDF...');

                // Inyectar nombre del docente autenticado en el bloque de encabezado institucional localmente
                const docJson = { ...res.data };
                if (docJson.bloques && Array.isArray(docJson.bloques)) {
                    docJson.bloques = docJson.bloques.map((b: any) => {
                        if (b.tipo === 'ENCABEZADO_INSTITUCIONAL' && user?.nombre_completo) {
                            return {
                                ...b,
                                contenido: {
                                    ...b.contenido,
                                    profesor: user.nombre_completo,
                                },
                            };
                        }
                        return b;
                    });
                }

                const nombreFinal = docJson.titulo_documento || `${params.tituloTipo} Generada con IA`;

                const savedFile = await TemplateService.saveTemplateDocument({
                    documentoJson: docJson,
                    ref_evaluacion: params.evalId,
                    ref_gestor: user.id,
                    tipo_documento: 'DOCUMENTO',
                    origen: 'IA',
                    nombrePersonalizado: nombreFinal,
                });

                updateAiGenerationProgress(jobId, 3, '¡Documento generado exitosamente!');

                const editUrl = `/docente/curso/${params.courseId}/evaluacion/${params.evalId}/plantilla?tipo=PRUEBA&archivoId=${savedFile.id}`;
                completeAiGeneration(jobId, savedFile.id, editUrl, savedFile.nombre);

                feedback.success(
                    'Documento Generado',
                    `"${savedFile.nombre}" ha sido compilado y guardado exitosamente.`
                );

                window.dispatchEvent(new CustomEvent('smarteval:refresh-files'));

                if (params.onSuccess) {
                    params.onSuccess(savedFile);
                }
            } catch (err: any) {
                console.error('[AiGenerationManager] Error en generación de evaluación:', err);
                failAiGeneration(jobId, err.message || 'Error al generar la evaluación con IA');
                feedback.error('Error de Generación', err.message || 'No fue posible completar la generación.');
            }
        })();

        return jobId;
    }

    /**
     * Orquesta la generación asíncrona de un instrumento (Rúbrica o Pauta de Cotejo).
     * No bloquea la UI y persiste entre cambios de página.
     */
    static launchInstrument(params: LaunchInstrumentParams): string {
        const jobId = startAiGeneration({
            tipoRecurso: 'INSTRUMENTO',
            tipoEspecifico: params.tipo,
            tituloDocumento: `${params.tituloInstrumento} - ${params.baseDocName || params.evalTitle}`,
            courseId: params.courseId,
            evalId: params.evalId,
        });

        feedback.info(
            'Generación iniciada',
            `El asistente IA está estructurando la ${params.tituloInstrumento.toLowerCase()} en segundo plano.`
        );

        // Tarea asíncrona independiente en segundo plano
        (async () => {
            try {
                const user = await loadUserProfile();
                if (!user) {
                    throw new Error('Debes iniciar sesión para generar instrumentos.');
                }

                updateAiGenerationProgress(jobId, 1, 'Analizando preguntas y reactivos del documento base...');

                const res = await AiService.generateInstrument({
                    ref_evaluacion: params.evalId,
                    tipo_instrumento: params.tipo,
                    prueba_json: params.baseJson,
                    instrucciones: params.prompt.trim(),
                    contexto_adicional: {
                        titulo_evaluacion: params.evalTitle,
                        nombre_documento_base: params.baseDocName,
                        nombre_curso: params.courseName,
                        codigo_curso: params.courseCode,
                        periodo: params.coursePeriod,
                    },
                });

                if (!res.success || !res.data) {
                    throw new Error(res.error || 'El modelo no devolvió una estructura de instrumento válida.');
                }

                updateAiGenerationProgress(jobId, 2, 'Estructurando matriz de evaluación y compilando PDF...');

                // Inyectar nombre del docente autenticado en el encabezado localmente
                const docJson = { ...res.data };
                if (docJson.bloques && Array.isArray(docJson.bloques)) {
                    docJson.bloques = docJson.bloques.map((b: any) => {
                        if (b.tipo === 'ENCABEZADO_INSTITUCIONAL' && user?.nombre_completo) {
                            return {
                                ...b,
                                contenido: {
                                    ...b.contenido,
                                    profesor: user.nombre_completo,
                                },
                            };
                        }
                        return b;
                    });
                }

                const nombreInstrumento = params.tipo === 'RUBRICA'
                    ? `Rúbrica - ${params.baseDocName || params.evalTitle}`
                    : `Pauta de Cotejo - ${params.baseDocName || params.evalTitle}`;

                const nombreFinal = docJson.titulo_documento || nombreInstrumento;

                const savedFile = await TemplateService.saveTemplateDocument({
                    documentoJson: docJson,
                    ref_evaluacion: params.evalId,
                    ref_gestor: user.id,
                    tipo_documento: 'INSTRUMENTO',
                    origen: 'IA',
                    nombrePersonalizado: nombreFinal,
                });

                updateAiGenerationProgress(jobId, 3, '¡Instrumento generado exitosamente!');

                const urlTipo = params.tipo === 'RUBRICA' ? 'RUBRICA' : 'PAUTA_COTEJO';
                const editUrl = `/docente/curso/${params.courseId}/evaluacion/${params.evalId}/plantilla?tipo=${urlTipo}&archivoId=${savedFile.id}`;
                completeAiGeneration(jobId, savedFile.id, editUrl, savedFile.nombre);

                feedback.success(
                    'Instrumento Generado',
                    `"${savedFile.nombre}" ha sido guardado exitosamente.`
                );

                window.dispatchEvent(new CustomEvent('smarteval:refresh-files'));

                if (params.onSuccess) {
                    params.onSuccess(savedFile);
                }
            } catch (err: any) {
                console.error('[AiGenerationManager] Error en generación de instrumento:', err);
                failAiGeneration(jobId, err.message || 'Error al generar el instrumento con IA');
                feedback.error('Error de Generación', err.message || 'No fue posible completar la generación del instrumento.');
            }
        })();

        return jobId;
    }
}
