import { supabase } from '../../utils/supabase';
import { QrPdfService } from '../documents/QrPdfService';
import { NotificationService } from '../NotificationService';
import type {
    Archivo,
    TipoDocumentoAcademico,
    UpdateFileDTO,
    QrCornerPosition,
    EstadoVisibilidadArchivo,
    EstadoIndexacion,
    NotificationEventType,
} from '../../types/database.types';

export interface UpdateFileMetadataDTO {
    nombre?: string;
    tipo_documento?: TipoDocumentoAcademico;
    qr_inyectado?: boolean;
    es_destacado?: boolean;
    es_contexto_ia?: boolean;
    estado_indexacion?: EstadoIndexacion;
}

const BUCKET_NAME = 'material-evaluaciones';

export class FileService {
    // Obtiene todos los archivos asociados a una evaluación
    static async getFilesByEvaluation(evalId: string, client = supabase): Promise<Archivo[]> {
        if (!evalId) return [];

        const { data, error } = await client
            .from('tabla_archivo')
            .select(`
                *,
                gestor:tabla_usuario!fk_archivo_gestor(*),
                tabla_vector(count)
            `)
            .eq('ref_evaluacion', evalId)
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(`Error al obtener archivos: ${error.message}`);
        }

        return ((data || []) as any[]).map((row) => ({
            ...row,
            chunks_count: Array.isArray(row.tabla_vector) && row.tabla_vector[0] ? row.tabla_vector[0].count : 0,
        })) as Archivo[];
    }

    // Sube un archivo físico a Supabase Storage y registra su metadata en tabla_archivo
    static async uploadPhysicalFile(
        file: File,
        params: {
            ref_evaluacion: string;
            ref_gestor: string;
            tipo_documento: TipoDocumentoAcademico;
            customName?: string;
            estado_visibilidad?: EstadoVisibilidadArchivo;
            fecha_disponibilidad?: string | null;
            qr_inyectado?: boolean;
            qr_position?: QrCornerPosition;
            evalUrl?: string;
            es_contexto_ia?: boolean;
        }
    ): Promise<Archivo> {
        if (!file) {
            throw new Error('Debes seleccionar un archivo para subir.');
        }

        const finalVisibilidad: EstadoVisibilidadArchivo =
            params.estado_visibilidad || (params.fecha_disponibilidad ? 'PROGRAMADO' : 'OCULTO');

        FileService.validateScheduledDate(finalVisibilidad, params.fecha_disponibilidad);

        // Validación de dependencia: No se puede publicar un archivo como VISIBLE si la evaluación está en OCULTO
        if (finalVisibilidad === 'VISIBLE') {
            const { data: evalData } = await supabase
                .from('tabla_evaluacion')
                .select('estado')
                .eq('id', params.ref_evaluacion)
                .maybeSingle();

            if (evalData && evalData.estado === 'OCULTO') {
                throw new Error('No es posible publicar un archivo como VISIBLE si la evaluación asociada se encuentra en estado OCULTO.');
            }
        }

        const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const timestamp = Date.now();
        const storagePath = `evaluaciones/${params.ref_evaluacion}/${timestamp}_${sanitizedFileName}`;
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

        let fileToUpload: File | Uint8Array = file;
        let rawStoragePath: string | null = null;
        const willInjectQr = isPdf && !!params.qr_inyectado && !!params.evalUrl;

        // 1. Si es PDF, preparar la subida de la versión activa y la copia de respaldo limpia (raw)
        if (isPdf) {
            const rawBuffer = await file.arrayBuffer();
            rawStoragePath = storagePath.replace(/(\.pdf)$/i, '_raw.pdf');

            // Guardar copia limpia de respaldo para permitir reconfiguración retroactiva
            const { error: rawUploadError } = await supabase.storage
                .from(BUCKET_NAME)
                .upload(rawStoragePath, rawBuffer, {
                    contentType: 'application/pdf',
                    upsert: true,
                });

            if (rawUploadError) {
                throw new Error(`Error al subir copia de respaldo a Storage: ${rawUploadError.message}`);
            }

            if (willInjectQr) {
                try {
                    fileToUpload = await QrPdfService.injectQrToPdf(rawBuffer, params.evalUrl!, {
                        position: params.qr_position || 'TOP_RIGHT',
                    });
                } catch (qrErr: any) {
                    await supabase.storage.from(BUCKET_NAME).remove([rawStoragePath]);
                    throw qrErr;
                }
            }
        }

        // 2. Subir binario activo a Supabase Storage
        const { error: uploadError } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(storagePath, fileToUpload, {
                contentType: file.type || 'application/octet-stream',
                cacheControl: '3600',
                upsert: true,
            });

        if (uploadError) {
            if (rawStoragePath) {
                await supabase.storage.from(BUCKET_NAME).remove([rawStoragePath]);
            }
            throw new Error(`Error al subir el archivo a Storage: ${uploadError.message}`);
        }

        // 3. Insertar registro en tabla_archivo
        const finalName = params.customName?.trim() || file.name;
        const mimeType = file.type || (isPdf ? 'application/pdf' : 'application/octet-stream');

        const { data, error: dbError } = await supabase
            .from('tabla_archivo')
            .insert({
                ref_evaluacion: params.ref_evaluacion,
                ref_gestor: params.ref_gestor,
                nombre: finalName,
                tipo_mime: mimeType,
                storage_path: storagePath,
                tipo_documento: params.tipo_documento,
                origen: 'SUBIDO',
                qr_inyectado: willInjectQr,
                estado_visibilidad: finalVisibilidad,
                fecha_disponibilidad: finalVisibilidad === 'PROGRAMADO' ? (params.fecha_disponibilidad || null) : null,
                es_contexto_ia: params.es_contexto_ia ?? false,
                estado_indexacion: params.es_contexto_ia ? 'PROCESSING' : 'NOT_INDEXED',
            })
            .select(`
                *,
                gestor:tabla_usuario!fk_archivo_gestor(*)
            `)
            .single();

        if (dbError) {
            // Intentar limpiar los binarios huérfanos en Storage si falló la BD
            const pathsToRemove = [storagePath, rawStoragePath].filter((p): p is string => Boolean(p));
            await supabase.storage.from(BUCKET_NAME).remove(pathsToRemove);
            throw new Error(`Error al registrar el archivo en la base de datos: ${dbError.message}`);
        }

        if (!params.es_contexto_ia && finalVisibilidad === 'VISIBLE') {
            FileService.dispatchFileNotification({
                ref_evaluacion: params.ref_evaluacion,
                ref_gestor: params.ref_gestor,
                nombre: finalName,
                tipo_documento: params.tipo_documento,
                file_id: data.id,
            });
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
        estado_visibilidad?: EstadoVisibilidadArchivo;
        fecha_disponibilidad?: string | null;
        es_contexto_ia?: boolean;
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

        const finalVisibilidad: EstadoVisibilidadArchivo =
            params.estado_visibilidad || (params.fecha_disponibilidad ? 'PROGRAMADO' : 'OCULTO');

        FileService.validateScheduledDate(finalVisibilidad, params.fecha_disponibilidad);

        // Validación de dependencia: No se puede registrar un enlace como VISIBLE si la evaluación está en OCULTO
        if (finalVisibilidad === 'VISIBLE') {
            const { data: evalData } = await supabase
                .from('tabla_evaluacion')
                .select('estado')
                .eq('id', params.ref_evaluacion)
                .maybeSingle();

            if (evalData && evalData.estado === 'OCULTO') {
                throw new Error('No es posible registrar un enlace como VISIBLE si la evaluación asociada se encuentra en estado OCULTO.');
            }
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
                estado_visibilidad: finalVisibilidad,
                fecha_disponibilidad: finalVisibilidad === 'PROGRAMADO' ? (params.fecha_disponibilidad || null) : null,
                es_contexto_ia: params.es_contexto_ia ?? false,
                estado_indexacion: params.es_contexto_ia ? 'PROCESSING' : 'NOT_INDEXED',
            })
            .select(`
                *,
                gestor:tabla_usuario!fk_archivo_gestor(*)
            `)
            .single();

        if (error) {
            throw new Error(`Error al registrar el enlace externo: ${error.message}`);
        }

        if (!params.es_contexto_ia && finalVisibilidad === 'VISIBLE') {
            FileService.dispatchFileNotification({
                ref_evaluacion: params.ref_evaluacion,
                ref_gestor: params.ref_gestor,
                nombre: cleanNombre,
                tipo_documento: params.tipo_documento || 'APOYO',
                file_id: data.id,
            });
        }

        return data as Archivo;
    }

    private static validateScheduledDate(
        visibilidad: EstadoVisibilidadArchivo,
        fechaDisponibilidad?: string | null
    ): void {
        if (visibilidad !== 'PROGRAMADO') return;

        if (!fechaDisponibilidad) {
            throw new Error('Debes indicar una fecha y hora de disponibilidad para programar la publicación.');
        }

        const parsedTime = new Date(fechaDisponibilidad).getTime();
        if (!Number.isFinite(parsedTime) || parsedTime <= Date.now()) {
            throw new Error('La fecha y hora programada debe ser estrictamente futura.');
        }
    }

    private static dispatchFileNotification(params: {
        ref_evaluacion: string;
        ref_gestor: string;
        nombre: string;
        tipo_documento?: TipoDocumentoAcademico;
        file_id: string;
    }): void {
        if (typeof window === 'undefined') return;

        const tipoEvento: NotificationEventType =
            params.tipo_documento === 'INSTRUMENTO' || (params.tipo_documento as string) === 'PAUTA'
                ? 'PAUTA_PUBLICADA'
                : 'MATERIAL_PUBLICADO';

        NotificationService.dispatch({
            tipo_evento: tipoEvento,
            payload: {
                ref_evaluacion: params.ref_evaluacion,
                ref_emisor: params.ref_gestor,
                titulo_material: params.nombre,
                file_id: params.file_id,
                tipo_documento: params.tipo_documento,
            },
        }).catch((err) => {
            console.warn('[FileService] Error no bloqueante al despachar notificación:', err);
        });
    }

    // Retorna la URL pública de previsualización (sujeta a disponibilidad)
    static getPreviewUrl(fileId: string): string {
        if (!fileId) return '#';
        return `/api/archivos/${fileId}`;
    }

    // Retorna la URL pública de descarga (sujeta a disponibilidad)
    static getDownloadUrl(fileId: string): string {
        if (!fileId) return '#';
        return `/api/archivos/${fileId}?download=1`;
    }

    // Retorna la URL de previsualización exclusiva para gestores (docente titular, co-docentes y ayudantes)
    static async getDocentePreviewUrl(fileId: string): Promise<string> {
        if (!fileId) return '#';
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        return token
            ? `/api/docente/archivos/${fileId}?token=${encodeURIComponent(token)}`
            : `/api/docente/archivos/${fileId}`;
    }

    // Retorna la URL de descarga exclusiva para gestores
    static async getDocenteDownloadUrl(fileId: string): Promise<string> {
        if (!fileId) return '#';
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        return token
            ? `/api/docente/archivos/${fileId}?download=1&token=${encodeURIComponent(token)}`
            : `/api/docente/archivos/${fileId}?download=1`;
    }

    // Descarga el Blob a través del API proxy seguro (por defecto usa el canal de gestor si isDocente=true)
    static async downloadBlob(fileId: string, isDocente: boolean = true): Promise<Blob> {
        if (!fileId) throw new Error('ID de archivo no válido.');

        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;

        const url = isDocente
            ? `/api/docente/archivos/${fileId}?download=1${token ? `&token=${encodeURIComponent(token)}` : ''}`
            : this.getDownloadUrl(fileId);

        const headers: HeadersInit = {};
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(url, { headers });
        if (!response.ok) {
            if (response.status === 401) {
                throw new Error('Debes iniciar sesión con una cuenta autorizada para descargar este archivo.');
            }
            if (response.status === 403) {
                throw new Error('No tienes permisos de gestión para descargar este archivo o aún no está disponible.');
            }
            if (response.status === 404) {
                throw new Error('El archivo solicitado no existe.');
            }
            throw new Error(`Error al descargar el archivo (HTTP ${response.status}).`);
        }

        return await response.blob();
    }

    // Gatilla la descarga nativa en el navegador
    static triggerBrowserDownload(blob: Blob, filename: string): void {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    }

    // Re-procesa un PDF existente para inyectar, remover o cambiar la posición del código QR
    static async reprocessPdfQr(params: {
        file: Archivo;
        evalUrl: string;
        injectQr: boolean;
        position?: QrCornerPosition;
    }): Promise<Archivo> {
        const { file, evalUrl, injectQr, position = 'TOP_RIGHT' } = params;

        if (!file.tipo_mime.includes('pdf')) {
            throw new Error('Solo se pueden inyectar códigos QR en documentos PDF.');
        }

        // 1. Obtener la copia limpia del PDF (o el actual si no existe _raw)
        const rawPath = file.storage_path.replace(/(\.pdf)$/i, '_raw.pdf');
        let rawBlob: Blob;
        const { data: rawData, error: rawError } = await supabase.storage.from(BUCKET_NAME).download(rawPath);
        if (rawError || !rawData) {
            const { data: activeData, error: activeError } = await supabase.storage.from(BUCKET_NAME).download(file.storage_path);
            if (activeError || !activeData) {
                throw new Error(`Error al recuperar el archivo original para procesar: ${activeError?.message || rawError?.message}`);
            }
            rawBlob = activeData;
        } else {
            rawBlob = rawData;
        }

        const rawBuffer = await rawBlob.arrayBuffer();

        // 2. Procesar según la configuración de injectQr
        let finalBytes: Uint8Array;
        if (injectQr) {
            finalBytes = await QrPdfService.injectQrToPdf(rawBuffer, evalUrl, { position });
        } else {
            finalBytes = new Uint8Array(rawBuffer);
        }

        // 3. Sobreescribir el archivo activo en Storage
        const { error: uploadError } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(file.storage_path, finalBytes, {
                contentType: 'application/pdf',
                upsert: true,
            });

        if (uploadError) {
            throw new Error(`Error al actualizar el PDF en almacenamiento: ${uploadError.message}`);
        }

        // 4. Actualizar tabla_archivo (solo metadatos, sin tocar estado_visibilidad)
        return await this.updateFileMetadata(file.id, {
            qr_inyectado: injectQr,
        });
    }

    // Actualiza exclusivamente metadatos de un archivo sin tocar ni validar estado_visibilidad / fecha_disponibilidad
    static async updateFileMetadata(fileId: string, dto: UpdateFileMetadataDTO): Promise<Archivo> {
        const updates: Record<string, any> = {};
        if (dto.nombre !== undefined) updates.nombre = dto.nombre.trim();
        if (dto.tipo_documento !== undefined) updates.tipo_documento = dto.tipo_documento;
        if (dto.qr_inyectado !== undefined) updates.qr_inyectado = dto.qr_inyectado;
        if (dto.es_destacado !== undefined) updates.es_destacado = dto.es_destacado;
        if (dto.es_contexto_ia !== undefined) updates.es_contexto_ia = dto.es_contexto_ia;
        if (dto.estado_indexacion !== undefined) updates.estado_indexacion = dto.estado_indexacion;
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

    // Actualiza exclusivamente estado_visibilidad y fecha_disponibilidad de un archivo
    static async updateFileVisibility(
        fileId: string,
        estado_visibilidad: EstadoVisibilidadArchivo,
        fecha_disponibilidad?: string | null
    ): Promise<Archivo> {
        const { data: prevFile } = await supabase
            .from('tabla_archivo')
            .select('estado_visibilidad, fecha_disponibilidad, tipo_documento, nombre, ref_evaluacion, ref_gestor, es_contexto_ia')
            .eq('id', fileId)
            .maybeSingle();

        if (estado_visibilidad === 'PROGRAMADO') {
            FileService.validateScheduledDate('PROGRAMADO', fecha_disponibilidad);
        }

        // Validación de dependencia: No se puede transicionar a VISIBLE si la evaluación está en OCULTO
        if (estado_visibilidad === 'VISIBLE' && prevFile?.estado_visibilidad !== 'VISIBLE') {
            const targetEvalId = prevFile?.ref_evaluacion;
            if (targetEvalId) {
                const { data: evalData } = await supabase
                    .from('tabla_evaluacion')
                    .select('estado')
                    .eq('id', targetEvalId)
                    .maybeSingle();

                if (evalData && evalData.estado === 'OCULTO') {
                    throw new Error('No es posible cambiar la visibilidad a VISIBLE porque la evaluación asociada se encuentra en estado OCULTO.');
                }
            }
        }

        const updates: Record<string, any> = {
            estado_visibilidad,
            updated_at: new Date().toISOString(),
        };

        if (
            (estado_visibilidad === 'OCULTO' || estado_visibilidad === 'VISIBLE') &&
            fecha_disponibilidad === undefined
        ) {
            updates.fecha_disponibilidad = null;
        } else if (fecha_disponibilidad !== undefined) {
            updates.fecha_disponibilidad = fecha_disponibilidad;
        }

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

        const prevEstado =
            prevFile?.estado_visibilidad ||
            (prevFile?.fecha_disponibilidad && new Date(prevFile.fecha_disponibilidad) > new Date()
                ? 'PROGRAMADO'
                : 'OCULTO');

        if (prevFile && !data.es_contexto_ia && prevEstado !== 'VISIBLE' && data.estado_visibilidad === 'VISIBLE') {
            FileService.dispatchFileNotification({
                ref_evaluacion: data.ref_evaluacion,
                ref_gestor: data.ref_gestor,
                nombre: data.nombre,
                tipo_documento: data.tipo_documento,
                file_id: data.id,
            });
        }

        return data as Archivo;
    }

    // Actualiza metadatos o disponibilidad de un archivo
    static async updateFile(fileId: string, dto: UpdateFileDTO): Promise<Archivo> {
        const { data: prevFile } = await supabase
            .from('tabla_archivo')
            .select('estado_visibilidad, fecha_disponibilidad, tipo_documento, nombre, ref_evaluacion, ref_gestor, es_contexto_ia')
            .eq('id', fileId)
            .maybeSingle();

        const targetVisibilidad: EstadoVisibilidadArchivo =
            dto.estado_visibilidad ?? prevFile?.estado_visibilidad ?? 'OCULTO';
        const targetFecha =
            dto.fecha_disponibilidad !== undefined ? dto.fecha_disponibilidad : prevFile?.fecha_disponibilidad;

        if (dto.estado_visibilidad === 'PROGRAMADO' || (targetVisibilidad === 'PROGRAMADO' && dto.fecha_disponibilidad !== undefined)) {
            FileService.validateScheduledDate('PROGRAMADO', targetFecha);
        }

        // Validación de dependencia: No se puede transicionar a VISIBLE si la evaluación está en OCULTO
        if (dto.estado_visibilidad === 'VISIBLE' && prevFile?.estado_visibilidad !== 'VISIBLE') {
            const targetEvalId = prevFile?.ref_evaluacion;
            if (targetEvalId) {
                const { data: evalData } = await supabase
                    .from('tabla_evaluacion')
                    .select('estado')
                    .eq('id', targetEvalId)
                    .maybeSingle();

                if (evalData && evalData.estado === 'OCULTO') {
                    throw new Error('No es posible cambiar la visibilidad a VISIBLE porque la evaluación asociada se encuentra en estado OCULTO.');
                }
            }
        }

        const updates: Record<string, any> = {};
        if (dto.nombre !== undefined) updates.nombre = dto.nombre.trim();
        if (dto.tipo_documento !== undefined) updates.tipo_documento = dto.tipo_documento;
        if (dto.estado_visibilidad !== undefined) {
            updates.estado_visibilidad = dto.estado_visibilidad;
            if (
                (dto.estado_visibilidad === 'OCULTO' || dto.estado_visibilidad === 'VISIBLE') &&
                dto.fecha_disponibilidad === undefined
            ) {
                updates.fecha_disponibilidad = null;
            }
        }
        if (dto.fecha_disponibilidad !== undefined) updates.fecha_disponibilidad = dto.fecha_disponibilidad;
        if (dto.qr_inyectado !== undefined) updates.qr_inyectado = dto.qr_inyectado;
        if (dto.es_destacado !== undefined) updates.es_destacado = dto.es_destacado;
        if (dto.es_contexto_ia !== undefined) updates.es_contexto_ia = dto.es_contexto_ia;
        if (dto.estado_indexacion !== undefined) updates.estado_indexacion = dto.estado_indexacion;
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

        const prevEstado =
            prevFile?.estado_visibilidad ||
            (prevFile?.fecha_disponibilidad && new Date(prevFile.fecha_disponibilidad) > new Date()
                ? 'PROGRAMADO'
                : 'OCULTO');

        if (prevFile && !data.es_contexto_ia && prevEstado !== 'VISIBLE' && data.estado_visibilidad === 'VISIBLE') {
            FileService.dispatchFileNotification({
                ref_evaluacion: data.ref_evaluacion,
                ref_gestor: data.ref_gestor,
                nombre: data.nombre,
                tipo_documento: data.tipo_documento,
                file_id: data.id,
            });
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

        // 2. Si es un archivo físico en Storage, borrarlo del bucket (incluyendo su copia _raw si existe)
        if (storagePath && !storagePath.startsWith('http://') && !storagePath.startsWith('https://')) {
            const rawPath = storagePath.replace(/(\.pdf)$/i, '_raw.pdf');
            await supabase.storage.from(BUCKET_NAME).remove([storagePath, rawPath]);
        }
    }

    /**
     * Alterna atómicamente el estado de archivo oficial destacado (DOCUMENTO o INSTRUMENTO).
     * Invoca la función RPC fn_asignar_archivo_destacado para garantizar la unicidad a nivel de BD.
     * Retorna el nuevo estado booleano de `es_destacado`.
     */
    static async setFeaturedFile(fileId: string): Promise<boolean> {
        if (!fileId) throw new Error('ID de archivo requerido');

        try {
            const { data, error } = await supabase.rpc('fn_asignar_archivo_destacado', {
                p_archivo_id: fileId,
            });

            if (error) {
                console.error('[FileService] Error llamando a fn_asignar_archivo_destacado:', error.message);
                throw new Error(error.message);
            }

            return !!data;
        } catch (e: any) {
            console.error('[FileService] Excepción al asignar archivo destacado:', e);
            throw e;
        }
    }

    /**
     * Obtiene los materiales oficiales destacados para una evaluación específica.
     */
    static async getFeaturedFiles(
        evalId: string,
        client = supabase
    ): Promise<{
        officialDocument: Archivo | null;
        officialInstrument: Archivo | null;
    }> {
        if (!evalId) return { officialDocument: null, officialInstrument: null };

        const { data, error } = await client
            .from('tabla_archivo')
            .select(`
                *,
                gestor:tabla_usuario!fk_archivo_gestor(*)
            `)
            .eq('ref_evaluacion', evalId)
            .eq('es_destacado', true);

        if (error) {
            console.error('[FileService] Error obteniendo archivos destacados:', error.message);
            return { officialDocument: null, officialInstrument: null };
        }

        const files = (data || []) as Archivo[];
        const officialDocument = files.find((f) => f.tipo_documento === 'DOCUMENTO') || null;
        const officialInstrument = files.find((f) => f.tipo_documento === 'INSTRUMENTO') || null;

        return { officialDocument, officialInstrument };
    }
}
