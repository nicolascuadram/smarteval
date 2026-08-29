import { supabase } from '../utils/supabase';
import type { Archivo, UploadFileDTO, UpdateFileDTO, TipoDocumentoAcademico } from '../types/database.types';

const BUCKET_NAME = 'material-evaluaciones';

export class FileService {
    // Obtiene todos los archivos asociados a una evaluación
    static async getFilesByEvaluation(evalId: string): Promise<Archivo[]> {
        if (!evalId) return [];

        const { data, error } = await supabase
            .from('tabla_archivo')
            .select(`
                *,
                gestor:tabla_usuario!fk_archivo_gestor(*)
            `)
            .eq('ref_evaluacion', evalId)
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(`Error al obtener archivos: ${error.message}`);
        }

        return (data || []) as Archivo[];
    }

    // Sube un archivo físico a Supabase Storage y registra su metadata en tabla_archivo
    static async uploadPhysicalFile(
        file: File,
        params: {
            ref_evaluacion: string;
            ref_gestor: string;
            tipo_documento: TipoDocumentoAcademico;
            customName?: string;
            fecha_disponibilidad?: string | null;
            qr_inyectado?: boolean;
        }
    ): Promise<Archivo> {
        if (!file) {
            throw new Error('Debes seleccionar un archivo para subir.');
        }

        const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const timestamp = Date.now();
        const storagePath = `evaluaciones/${params.ref_evaluacion}/${timestamp}_${sanitizedFileName}`;

        // 1. Subir binario a Supabase Storage
        const { error: uploadError } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(storagePath, file, {
                cacheControl: '3600',
                upsert: false,
            });

        if (uploadError) {
            throw new Error(`Error al subir el archivo a Storage: ${uploadError.message}`);
        }

        // 2. Insertar registro en tabla_archivo
        const finalName = params.customName?.trim() || file.name;
        const mimeType = file.type || 'application/octet-stream';

        const { data, error: dbError } = await supabase
            .from('tabla_archivo')
            .insert({
                ref_evaluacion: params.ref_evaluacion,
                ref_gestor: params.ref_gestor,
                nombre: finalName,
                tipo_mime: mimeType,
                storage_path: storagePath,
                tipo_documento: params.tipo_documento,
                origen: 'MANUAL',
                qr_inyectado: params.qr_inyectado ?? false,
                fecha_disponibilidad: params.fecha_disponibilidad || null,
            })
            .select(`
                *,
                gestor:tabla_usuario!fk_archivo_gestor(*)
            `)
            .single();

        if (dbError) {
            // Intentar limpiar el archivo huérfano en Storage si falló la BD
            await supabase.storage.from(BUCKET_NAME).remove([storagePath]);
            throw new Error(`Error al registrar el archivo en la base de datos: ${dbError.message}`);
        }

        return data as Archivo;
    }

    // Registra un enlace multimedia externo (YouTube o Vimeo) como archivo de apoyo
    static async registerExternalMedia(params: {
        ref_evaluacion: string;
        ref_gestor: string;
        nombre: string;
        url: string;
        tipo_documento?: TipoDocumentoAcademico;
        fecha_disponibilidad?: string | null;
    }): Promise<Archivo> {
        const cleanUrl = params.url.trim();
        const cleanNombre = params.nombre.trim();

        if (!cleanUrl || !cleanNombre) {
            throw new Error('El nombre y la URL del enlace multimedia son obligatorios.');
        }

        let mimeType = 'video/mp4';
        if (cleanUrl.includes('youtube.com') || cleanUrl.includes('youtu.be')) {
            mimeType = 'video/youtube';
        } else if (cleanUrl.includes('vimeo.com')) {
            mimeType = 'video/vimeo';
        }

        const { data, error } = await supabase
            .from('tabla_archivo')
            .insert({
                ref_evaluacion: params.ref_evaluacion,
                ref_gestor: params.ref_gestor,
                nombre: cleanNombre,
                tipo_mime: mimeType,
                storage_path: cleanUrl,
                tipo_documento: params.tipo_documento || 'APOYO',
                origen: 'MANUAL',
                qr_inyectado: false,
                fecha_disponibilidad: params.fecha_disponibilidad || null,
            })
            .select(`
                *,
                gestor:tabla_usuario!fk_archivo_gestor(*)
            `)
            .single();

        if (error) {
            throw new Error(`Error al registrar el enlace externo: ${error.message}`);
        }

        return data as Archivo;
    }

    // Genera una URL de descarga firmada temporal para archivos privados
    static async getDownloadUrl(storagePath: string): Promise<string> {
        if (!storagePath) return '#';

        // Si es un enlace externo (YouTube/Vimeo) retornamos la URL directamente
        if (storagePath.startsWith('http://') || storagePath.startsWith('https://')) {
            return storagePath;
        }

        const { data, error } = await supabase.storage
            .from(BUCKET_NAME)
            .createSignedUrl(storagePath, 3600); // Válida por 1 hora

        if (error || !data) {
            throw new Error(`No se pudo generar el enlace de descarga: ${error?.message}`);
        }

        return data.signedUrl;
    }

    // Actualiza metadatos o disponibilidad de un archivo
    static async updateFile(fileId: string, dto: UpdateFileDTO): Promise<Archivo> {
        const updates: any = {};
        if (dto.nombre !== undefined) updates.nombre = dto.nombre.trim();
        if (dto.tipo_documento !== undefined) updates.tipo_documento = dto.tipo_documento;
        if (dto.fecha_disponibilidad !== undefined) updates.fecha_disponibilidad = dto.fecha_disponibilidad;
        if (dto.qr_inyectado !== undefined) updates.qr_inyectado = dto.qr_inyectado;
        updates.updated_at = new Date().toISOString();

        const { data, error } = await supabase
            .from('tabla_archivo')
            .update(updates)
            .eq('id', fileId)
            .select(`
                *,
                gestor:tabla_usuario!fk_archivo_gestor(*)
            `)
            .single();

        if (error) {
            throw new Error(error.message);
        }

        return data as Archivo;
    }

    // Elimina un archivo de la base de datos y de Supabase Storage
    static async deleteFile(fileId: string, storagePath?: string): Promise<void> {
        // 1. Borrar registro en BD
        const { error: dbError } = await supabase
            .from('tabla_archivo')
            .delete()
            .eq('id', fileId);

        if (dbError) {
            throw new Error(dbError.message);
        }

        // 2. Si es un archivo físico en Storage, borrarlo del bucket
        if (storagePath && !storagePath.startsWith('http://') && !storagePath.startsWith('https://')) {
            await supabase.storage.from(BUCKET_NAME).remove([storagePath]);
        }
    }
}
