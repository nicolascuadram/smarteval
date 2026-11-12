import { supabase, getAdminClient } from '../../utils/supabase';
import type { Evaluacion, CreateEvaluationDTO, UpdateEvaluationDTO, EstadoEvaluacion, UpdateFileDTO, Archivo } from '../../types/database.types';
import { NotificationService } from '../NotificationService';
import { FileService } from './FileService';

export class EvaluationService {
    // Genera un slug único amigable a partir del título o código
    private static generateSlug(title: string): string {
        const base = title
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '') // Quitar tildes
            .replace(/[^a-z0-9]+/g, '-')     // Reemplazar caracteres especiales por guiones
            .replace(/^-+|-+$/g, '');        // Quitar guiones en extremos

        const randomSuffix = Math.random().toString(36).substring(2, 6);
        return `${base || 'eval'}-${randomSuffix}`;
    }

    // Obtiene todas las evaluaciones asociadas a un curso específico (con conteo relacional directo)
    static async getEvaluationsByCourse(courseId: string): Promise<Evaluacion[]> {
        if (!courseId) return [];

        const { data, error } = await supabase
            .from('tabla_evaluacion')
            .select(`
                *,
                gestor:tabla_usuario!fk_evaluacion_gestor(*),
                curso:tabla_curso!fk_evaluacion_curso(*),
                archivos:tabla_archivo!fk_archivo_evaluacion(count)
            `)
            .eq('ref_curso', courseId)
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(`Error al obtener evaluaciones: ${error.message}`);
        }

        return (data || []).map((ev: any) => {
            const count = ev.archivos?.[0]?.count ?? 0;
            const { archivos, ...cleanEv } = ev;
            return {
                ...cleanEv,
                archivos_count: count,
            } as Evaluacion;
        });
    }

    // Obtiene una evaluación específica por su ID
    static async getEvaluationById(evalId: string, client?: any): Promise<Evaluacion | null> {
        if (!evalId) return null;

        let db = client;
        if (!db) {
            if (typeof window === 'undefined') {
                try {
                    const admin = getAdminClient();
                    db = (admin && typeof admin.from === 'function') ? admin : supabase;
                } catch {
                    db = supabase;
                }
            } else {
                db = supabase;
            }
        }

        const { data, error } = await db
            .from('tabla_evaluacion')
            .select(`
                *,
                gestor:tabla_usuario!fk_evaluacion_gestor(*),
                curso:tabla_curso!fk_evaluacion_curso(*),
                archivos:tabla_archivo!fk_archivo_evaluacion(count)
            `)
            .eq('id', evalId)
            .single();

        if (error || !data) {
            return null;
        }

        const count = (data as any).archivos?.[0]?.count ?? 0;
        const { archivos, ...cleanEv } = data as any;
        return {
            ...cleanEv,
            archivos_count: count,
        } as Evaluacion;
    }

    // Obtiene una evaluación por su slug_url (para acceso público/QR)
    static async getEvaluationBySlug(slug: string, client = supabase): Promise<Evaluacion | null> {
        if (!slug) return null;

        const { data, error } = await client
            .from('tabla_evaluacion')
            .select(`
                *,
                gestor:tabla_usuario!fk_evaluacion_gestor(*),
                curso:tabla_curso!fk_evaluacion_curso(*),
                archivos:tabla_archivo!fk_archivo_evaluacion(count)
            `)
            .eq('slug_url', slug)
            .single();

        if (error || !data) {
            return null;
        }

        const count = (data as any).archivos?.[0]?.count ?? 0;
        const { archivos, ...cleanEv } = data as any;
        return {
            ...cleanEv,
            archivos_count: count,
        } as Evaluacion;
    }

    // Crea una nueva evaluación generando un UUID único para id y slug_url
    static async createEvaluation(dto: CreateEvaluationDTO): Promise<Evaluacion> {
        const cleanTitulo = dto.titulo.trim();

        if (!cleanTitulo) {
            throw new Error('El título de la evaluación es obligatorio.');
        }

        const newId = crypto.randomUUID();

        const { data, error } = await supabase
            .from('tabla_evaluacion')
            .insert({
                id: newId,
                ref_curso: dto.ref_curso,
                ref_gestor: dto.ref_gestor,
                titulo: cleanTitulo,
                tipo: dto.tipo,
                slug_url: newId,
                estado: dto.estado || 'OCULTO',
            })
            .select(`
                *,
                gestor:tabla_usuario!fk_evaluacion_gestor(*),
                curso:tabla_curso!fk_evaluacion_curso(*)
            `)
            .single();

        if (error) {
            throw new Error(error.message);
        }

        return data as Evaluacion;
    }

    // Actualiza los metadatos o estado de una evaluación
    static async updateEvaluation(
        evalId: string,
        dto: UpdateEvaluationDTO & { motivo?: 'DOCENTE_MANUAL' | 'REVELACION_PROGRAMADA' }
    ): Promise<Evaluacion> {
        let prevEstado: EstadoEvaluacion | undefined;
        if (dto.estado === 'VISIBLE') {
            try {
                const { data: prevEval } = await supabase
                    .from('tabla_evaluacion')
                    .select('estado')
                    .eq('id', evalId)
                    .single();
                prevEstado = prevEval?.estado;
            } catch {
                // Continuar si no se pudo consultar el estado previo
            }
        }

        const updates: any = {};
        if (dto.titulo !== undefined) updates.titulo = dto.titulo.trim();
        if (dto.tipo !== undefined) updates.tipo = dto.tipo;
        if (dto.estado !== undefined) updates.estado = dto.estado;
        if (dto.slug_url !== undefined) updates.slug_url = dto.slug_url.trim();
        updates.updated_at = new Date().toISOString();

        const { data, error } = await supabase
            .from('tabla_evaluacion')
            .update(updates)
            .eq('id', evalId)
            .select(`
                *,
                gestor:tabla_usuario!fk_evaluacion_gestor(*),
                curso:tabla_curso!fk_evaluacion_curso(*)
            `)
            .single();

        if (error) {
            throw new Error(error.message);
        }

        // Si transicionó a VISIBLE desde un estado no VISIBLE, despachar notificación al curso
        if (dto.estado === 'VISIBLE' && prevEstado !== 'VISIBLE' && data) {
            try {
                await NotificationService.dispatch({
                    tipo_evento: 'EVALUACION_INICIADA',
                    payload: {
                        ref_evaluacion: data.id,
                        ref_curso: data.ref_curso,
                        ref_emisor: data.ref_gestor,
                        titulo: 'Evaluación disponible: ' + data.titulo,
                        metadata: {
                            origen: dto.motivo || 'DOCENTE_MANUAL',
                        },
                    },
                });
            } catch (notifErr) {
                console.warn('[EvaluationService.updateEvaluation] Error no bloqueante al despachar EVALUACION_INICIADA:', notifErr);
            }
        }

        return data as Evaluacion;
    }

    // Alterna o establece explícitamente el estado de visibilidad de la evaluación
    static async setEvaluationVisibility(
        evalId: string,
        estado: EstadoEvaluacion,
        motivo: 'DOCENTE_MANUAL' | 'REVELACION_PROGRAMADA' = 'DOCENTE_MANUAL'
    ): Promise<Evaluacion> {
        return await this.updateEvaluation(evalId, { estado, motivo });
    }

    // Publica la evaluación a VISIBLE y a su vez publica un archivo a VISIBLE de forma atómica/coordinada
    static async publishEvaluationWithFile(
        evalId: string,
        fileId: string,
        fileUpdates?: UpdateFileDTO
    ): Promise<{ evaluacion: Evaluacion; archivo: Archivo }> {
        // 1. Establecer primero la evaluación como VISIBLE
        const evaluacion = await this.setEvaluationVisibility(evalId, 'VISIBLE', 'DOCENTE_MANUAL');

        // 2. Con la evaluación ya VISIBLE, actualizar el archivo a VISIBLE (superando la guarda de dependencia)
        const archivo = await FileService.updateFile(fileId, {
            ...fileUpdates,
            estado_visibilidad: 'VISIBLE',
        });

        return { evaluacion, archivo };
    }

    // Elimina una evaluación
    static async deleteEvaluation(evalId: string): Promise<void> {
        const { error } = await supabase
            .from('tabla_evaluacion')
            .delete()
            .eq('id', evalId);

        if (error) {
            throw new Error(error.message);
        }
    }
}
