import { supabase } from '../utils/supabase';
import type { Evaluacion, CreateEvaluationDTO, UpdateEvaluationDTO } from '../types/database.types';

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

    // Obtiene todas las evaluaciones asociadas a un curso específico
    static async getEvaluationsByCourse(courseId: string): Promise<Evaluacion[]> {
        if (!courseId) return [];

        const { data, error } = await supabase
            .from('tabla_evaluacion')
            .select(`
                *,
                gestor:tabla_usuario!fk_evaluacion_gestor(*),
                curso:tabla_curso!fk_evaluacion_curso(*)
            `)
            .eq('ref_curso', courseId)
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(`Error al obtener evaluaciones: ${error.message}`);
        }

        const evaluations = (data || []) as Evaluacion[];

        // Contar archivos por evaluación
        for (const ev of evaluations) {
            const { count, error: countError } = await supabase
                .from('tabla_archivo')
                .select('*', { count: 'exact', head: true })
                .eq('ref_evaluacion', ev.id);

            ev.archivos_count = countError ? 0 : (count || 0);
        }

        return evaluations;
    }

    // Obtiene una evaluación específica por su ID
    static async getEvaluationById(evalId: string): Promise<Evaluacion | null> {
        if (!evalId) return null;

        const { data, error } = await supabase
            .from('tabla_evaluacion')
            .select(`
                *,
                gestor:tabla_usuario!fk_evaluacion_gestor(*),
                curso:tabla_curso!fk_evaluacion_curso(*)
            `)
            .eq('id', evalId)
            .single();

        if (error || !data) {
            return null;
        }

        return data as Evaluacion;
    }

    // Obtiene una evaluación por su slug_url (para acceso público/QR)
    static async getEvaluationBySlug(slug: string): Promise<Evaluacion | null> {
        if (!slug) return null;

        const { data, error } = await supabase
            .from('tabla_evaluacion')
            .select(`
                *,
                gestor:tabla_usuario!fk_evaluacion_gestor(*),
                curso:tabla_curso!fk_evaluacion_curso(*)
            `)
            .eq('slug_url', slug)
            .single();

        if (error || !data) {
            return null;
        }

        return data as Evaluacion;
    }

    // Crea una nueva evaluación
    static async createEvaluation(dto: CreateEvaluationDTO): Promise<Evaluacion> {
        const cleanTitulo = dto.titulo.trim();

        if (!cleanTitulo) {
            throw new Error('El título de la evaluación es obligatorio.');
        }

        const slugUrl = dto.slug_url ? dto.slug_url.trim() : this.generateSlug(cleanTitulo);

        const { data, error } = await supabase
            .from('tabla_evaluacion')
            .insert({
                ref_curso: dto.ref_curso,
                ref_gestor: dto.ref_gestor,
                titulo: cleanTitulo,
                tipo: dto.tipo,
                slug_url: slugUrl,
                estado: dto.estado || 'PENDIENTE',
            })
            .select(`
                *,
                gestor:tabla_usuario!fk_evaluacion_gestor(*),
                curso:tabla_curso!fk_evaluacion_curso(*)
            `)
            .single();

        if (error) {
            if (error.code === '23505') {
                // Slug duplicado, reintentar con otro sufijo
                const retrySlug = this.generateSlug(`${cleanTitulo}-${Date.now().toString(36)}`);
                const retry = await supabase
                    .from('tabla_evaluacion')
                    .insert({
                        ref_curso: dto.ref_curso,
                        ref_gestor: dto.ref_gestor,
                        titulo: cleanTitulo,
                        tipo: dto.tipo,
                        slug_url: retrySlug,
                        estado: dto.estado || 'PENDIENTE',
                    })
                    .select(`
                        *,
                        gestor:tabla_usuario!fk_evaluacion_gestor(*),
                        curso:tabla_curso!fk_evaluacion_curso(*)
                    `)
                    .single();

                if (retry.error) throw new Error(retry.error.message);
                return retry.data as Evaluacion;
            }
            throw new Error(error.message);
        }

        return data as Evaluacion;
    }

    // Actualiza los metadatos o estado de una evaluación
    static async updateEvaluation(evalId: string, dto: UpdateEvaluationDTO): Promise<Evaluacion> {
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

        return data as Evaluacion;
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
