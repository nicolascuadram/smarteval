import type { DocumentoPlantillaJSON } from '../types/template.types';

export type TipoEvaluacionGenerativa = 'PRUEBA' | 'LABORATORIO' | 'TAREA' | 'PROYECTO';
export type TipoInstrumentoGenerativo = 'RUBRICA' | 'PAUTA_COTEJO';

export interface GenerateEvaluationDTO {
    ref_evaluacion: string;
    instrucciones: string;
    tipo_evaluacion?: TipoEvaluacionGenerativa;
    num_preguntas?: number;
    modalidad_preferida?: 'MIXTA' | 'DESARROLLO' | 'SELECCION_MULTIPLE' | 'SUB_INCISOS';
    modelo_override?: string;
    contexto_adicional?: Record<string, any>;
    job_id?: string;
    ref_gestor?: string;
    nombre_docente?: string;
    archivos_ids?: string[];
    titulo_documento?: string;
}

export interface GenerateInstrumentDTO {
    ref_evaluacion: string;
    tipo_instrumento: TipoInstrumentoGenerativo;
    prueba_json: Record<string, any>;
    ref_archivo_base?: string;
    instrucciones?: string;
    modelo_override?: string;
    contexto_adicional?: Record<string, any>;
    job_id?: string;
    ref_gestor?: string;
    nombre_docente?: string;
    titulo_documento?: string;
}

export interface GenerateResponseDTO {
    success: boolean;
    data: DocumentoPlantillaJSON;
    modelo_utilizado: string;
    latencia_segundos: number;
    tokens: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
    };
    chunks_utilizados?: Array<{
        id: string;
        nombre_archivo: string;
        similarity: number;
        chunk_idx: number;
        content: string;
    }>;
    traza?: Record<string, any>;
    archivo_id?: string;
    nombre_archivo?: string;
}

export class AiService {
    /**
     * Genera un documento de evaluación (Prueba, Laboratorio, Tarea, Proyecto) mediante LLM y RAG.
     */
    static async generateEvaluation(params: GenerateEvaluationDTO): Promise<GenerateResponseDTO> {
        const response = await fetch('/api/generate/evaluation', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(params),
        });

        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.detail || err.error || 'Error al generar la propuesta de evaluación.');
        }

        return await response.json();
    }

    /**
     * Genera un instrumento de evaluación (Rúbrica o Pauta de Cotejo) in-context a partir de un documento base.
     */
    static async generateInstrument(params: GenerateInstrumentDTO): Promise<GenerateResponseDTO> {
        const response = await fetch('/api/generate/instrument', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(params),
        });

        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.detail || err.error || 'Error al generar el instrumento de evaluación.');
        }

        return await response.json();
    }
}
