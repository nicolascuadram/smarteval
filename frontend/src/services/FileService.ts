import { supabase } from '../utils/supabase';
import type { Archivo, TipoDocumentoAcademico, UpdateFileDTO, QrCornerPosition } from '../types/database.types';

const BUCKET_NAME = 'material-evaluaciones';

export class FileService {
    // Obtiene todos los archivos asociados a una evaluación
    static async getFilesByEvaluation(evalId: string): Promise<Archivo[]> {
        if (!evalId) return [];

        const { data, error } = await supabase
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

        const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const timestamp = Date.now();
        const storagePath = `evaluaciones/${params.ref_evaluacion}/${timestamp}_${sanitizedFileName}`;
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

        let fileToUpload: File | Uint8Array = file;
        const willInjectQr = isPdf && !!params.qr_inyectado && !!params.evalUrl;

        // 1. Si es PDF, preparar la subida de la versión activa y la copia de respaldo limpia (raw)
        if (isPdf) {
            const rawBuffer = await file.arrayBuffer();
            const rawStoragePath = storagePath.replace(/(\.pdf)$/i, '_raw.pdf');

            // Guardar copia limpia de respaldo para permitir reconfiguración retroactiva
            await supabase.storage
                .from(BUCKET_NAME)
                .upload(rawStoragePath, rawBuffer, {
                    contentType: 'application/pdf',
                    upsert: true,
                });

            if (willInjectQr) {
                const { QrPdfService } = await import('./QrPdfService');
                fileToUpload = await QrPdfService.injectQrToPdf(rawBuffer, params.evalUrl!, {
                    position: params.qr_position || 'TOP_RIGHT',
                });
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
                fecha_disponibilidad: params.fecha_disponibilidad || null,
                es_contexto_ia: params.es_contexto_ia ?? false,
                estado_indexacion: params.es_contexto_ia ? 'PROCESSING' : 'NOT_INDEXED',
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

        return data as Archivo;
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
            const { QrPdfService } = await import('./QrPdfService');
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

        // 4. Actualizar tabla_archivo
        return await this.updateFile(file.id, {
            qr_inyectado: injectQr,
        });
    }

    // Actualiza metadatos o disponibilidad de un archivo
    static async updateFile(fileId: string, dto: UpdateFileDTO): Promise<Archivo> {
        const updates: any = {};
        if (dto.nombre !== undefined) updates.nombre = dto.nombre.trim();
        if (dto.tipo_documento !== undefined) updates.tipo_documento = dto.tipo_documento;
        if (dto.fecha_disponibilidad !== undefined) updates.fecha_disponibilidad = dto.fecha_disponibilidad;
        if (dto.qr_inyectado !== undefined) updates.qr_inyectado = dto.qr_inyectado;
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
}
