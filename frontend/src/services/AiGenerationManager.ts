import { AiService, type TipoEvaluacionGenerativa, type TipoInstrumentoGenerativo } from './AiService';
import { TemplateService } from './TemplateService';
import { ContextService } from './ContextService';
import { FileService } from './FileService';
import { loadUserProfile } from '../stores/authStore';
import { feedback } from '../utils/feedback';
import { generarNombrePorDefecto } from '../utils/templateNaming';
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
    selectedFiles?: Archivo[];
    hasContextFiles?: boolean;
    existingFiles?: Archivo[];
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
    baseFileId?: string;
    courseName?: string;
    courseCode?: string;
    coursePeriod?: string;
    existingFiles?: Archivo[];
    onSuccess?: (archivo: Archivo) => void;
}

export class AiGenerationManager {
    /**
     * Orquesta la generación asíncrona de un documento de evaluación (Prueba, Laboratorio, Tarea, Proyecto).
     * No bloquea la UI y persiste entre cambios de página.
     */
    static launchEvaluation(params: LaunchEvaluationParams): string {
        const selectedFiles = params.selectedFiles || [];
        const filesToProcess = selectedFiles.filter(
            (f) => f.estado_indexacion !== 'SUCCESS'
        );
        const requiresIndexing = filesToProcess.length > 0;
        const totalSteps = requiresIndexing ? 4 : 3;

        const initialStepDesc = requiresIndexing
            ? `Indexando documentos seleccionados (1 de ${filesToProcess.length})...`
            : (selectedFiles.length > 0
                ? 'Consultando material bibliográfico con RAG y pgvector...'
                : 'Recuperando contexto curricular y pedagógico...');

        const existingFiles = params.existingFiles || [];
        let nombreDocumento = generarNombrePorDefecto(params.tipo, existingFiles);

        const jobId = startAiGeneration({
            tipoRecurso: 'DOCUMENTO',
            tipoEspecifico: params.tipo,
            tituloDocumento: nombreDocumento,
            courseId: params.courseId,
            evalId: params.evalId,
            totalPasos: totalSteps,
            descripcionPaso: initialStepDesc,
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

                if (!params.existingFiles) {
                    try {
                        const freshFiles = await FileService.getFilesByEvaluation(params.evalId);
                        nombreDocumento = generarNombrePorDefecto(params.tipo, freshFiles);
                    } catch {
                        // Conservar nombre ya calculado
                    }
                }

                // Paso 1 (si requiere indexación previa de archivos no indexados):
                if (requiresIndexing) {
                    for (let i = 0; i < filesToProcess.length; i++) {
                        const file = filesToProcess[i];
                        updateAiGenerationProgress(
                            jobId,
                            1,
                            `Indexando documentos seleccionados (${i + 1} de ${filesToProcess.length}: "${file.nombre}")...`
                        );

                        try {
                            await ContextService.indexFile(file.id, params.evalId);

                            // Sondeo reactivo hasta que estado_indexacion sea 'SUCCESS' (o max 60s)
                            const startTime = Date.now();
                            while (Date.now() - startTime < 60000) {
                                await new Promise((r) => setTimeout(r, 1500));
                                try {
                                    const status = await ContextService.getStatus(file.id);
                                    if (status.estado_indexacion === 'SUCCESS') {
                                        break;
                                    } else if (status.estado_indexacion === 'FAILED') {
                                        console.warn(`[AiGenerationManager] Indexación falló para "${file.nombre}".`);
                                        break;
                                    }
                                } catch {
                                    // Ignorar error transitorio de sondeo
                                }
                            }
                        } catch (idxErr: any) {
                            console.warn(`[AiGenerationManager] Error al iniciar indexación de "${file.nombre}":`, idxErr);
                        }
                    }
                }

                // Paso de Recuperación RAG (Paso 2 si hubo indexación, o Paso 1):
                const ragStepNum = requiresIndexing ? 2 : 1;
                updateAiGenerationProgress(
                    jobId,
                    ragStepNum,
                    selectedFiles.length > 0
                        ? 'Consultando material bibliográfico con RAG y pgvector...'
                        : 'Recuperando contexto curricular y pedagógico...'
                );

                const res = await AiService.generateEvaluation({
                    ref_evaluacion: params.evalId,
                    tipo_evaluacion: params.tipo,
                    instrucciones: params.prompt.trim(),
                    job_id: jobId,
                    ref_gestor: user.id,
                    nombre_docente: user.nombre_completo,
                    archivos_ids: selectedFiles.map((f) => f.id),
                    titulo_documento: nombreDocumento,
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

                // Paso de Ensamblado y Compilación PDF:
                const compileStepNum = requiresIndexing ? 3 : 2;
                updateAiGenerationProgress(jobId, compileStepNum, 'Ensamblando bloques institucionales y compilando PDF...');

                let archivoId = res.archivo_id;
                let nombreFinal = nombreDocumento;

                // Compilar el PDF real con @react-pdf/renderer y persistir en Supabase Storage
                try {
                    const docJson = {
                        ...res.data,
                        titulo_documento: nombreDocumento,
                    };
                    const savedFile = await TemplateService.saveTemplateDocument({
                        archivoId: archivoId || undefined,
                        documentoJson: docJson,
                        ref_evaluacion: params.evalId,
                        ref_gestor: user.id,
                        tipo_documento: 'DOCUMENTO',
                        origen: 'IA',
                        nombrePersonalizado: nombreFinal,
                    });
                    archivoId = savedFile.id;
                    nombreFinal = savedFile.nombre;
                } catch (compileErr) {
                    console.error('[AiGenerationManager] Error al compilar PDF real en cliente:', compileErr);
                }

                const finalStepNum = requiresIndexing ? 4 : 3;
                updateAiGenerationProgress(jobId, finalStepNum, '¡Documento generado exitosamente!');

                const editUrl = `/docente/curso/${params.courseId}/evaluacion/${params.evalId}/plantilla?tipo=PRUEBA&archivoId=${archivoId}`;
                completeAiGeneration(jobId, archivoId, editUrl, nombreFinal);

                feedback.success(
                    'Documento Generado',
                    `"${nombreFinal}" ha sido compilado y guardado exitosamente.`
                );

                window.dispatchEvent(new CustomEvent('smarteval:refresh-files'));

                if (params.onSuccess) {
                    params.onSuccess({ id: archivoId, nombre: nombreFinal } as Archivo);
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
        const existingFiles = params.existingFiles || [];
        let nombreInstrumento = generarNombrePorDefecto(params.tipo, existingFiles);

        const jobId = startAiGeneration({
            tipoRecurso: 'INSTRUMENTO',
            tipoEspecifico: params.tipo,
            tituloDocumento: nombreInstrumento,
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

                if (!params.existingFiles) {
                    try {
                        const freshFiles = await FileService.getFilesByEvaluation(params.evalId);
                        nombreInstrumento = generarNombrePorDefecto(params.tipo, freshFiles);
                    } catch {
                        // Conservar nombre ya calculado
                    }
                }

                updateAiGenerationProgress(jobId, 1, 'Analizando preguntas y reactivos del documento base...');

                const res = await AiService.generateInstrument({
                    ref_evaluacion: params.evalId,
                    tipo_instrumento: params.tipo,
                    prueba_json: params.baseJson,
                    ref_archivo_base: params.baseFileId,
                    instrucciones: params.prompt.trim(),
                    job_id: jobId,
                    ref_gestor: user.id,
                    nombre_docente: user.nombre_completo,
                    titulo_documento: nombreInstrumento,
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

                let archivoId = res.archivo_id;
                let nombreFinal = nombreInstrumento;

                // Compilar el PDF real con @react-pdf/renderer y persistir en Supabase Storage
                try {
                    const docJson = {
                        ...res.data,
                        titulo_documento: nombreInstrumento,
                    };
                    const savedFile = await TemplateService.saveTemplateDocument({
                        archivoId: archivoId || undefined,
                        documentoJson: docJson,
                        ref_evaluacion: params.evalId,
                        ref_gestor: user.id,
                        tipo_documento: 'INSTRUMENTO',
                        origen: 'IA',
                        nombrePersonalizado: nombreFinal,
                    });
                    archivoId = savedFile.id;
                    nombreFinal = savedFile.nombre;
                } catch (compileErr) {
                    console.error('[AiGenerationManager] Error al compilar PDF real en cliente:', compileErr);
                }

                updateAiGenerationProgress(jobId, 3, '¡Instrumento generado exitosamente!');

                const urlTipo = params.tipo === 'RUBRICA' ? 'RUBRICA' : 'PAUTA_COTEJO';
                const editUrl = `/docente/curso/${params.courseId}/evaluacion/${params.evalId}/plantilla?tipo=${urlTipo}&archivoId=${archivoId}`;
                completeAiGeneration(jobId, archivoId, editUrl, nombreFinal);

                feedback.success(
                    'Instrumento Generado',
                    `"${nombreFinal}" ha sido guardado exitosamente.`
                );

                window.dispatchEvent(new CustomEvent('smarteval:refresh-files'));

                if (params.onSuccess) {
                    params.onSuccess({ id: archivoId, nombre: nombreFinal } as Archivo);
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
