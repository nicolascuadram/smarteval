import React from 'react';
import { supabase } from '../utils/supabase';
import type { DocumentoPlantillaJSON } from '../types/template.types';
import type { Archivo, TipoDocumentoAcademico, QrCornerPosition } from '../types/database.types';

const BUCKET_NAME = 'material-evaluaciones';

export interface SaveTemplateParams {
    archivoId?: string; // Si existe, se actualiza el registro existente
    documentoJson: DocumentoPlantillaJSON;
    ref_evaluacion: string;
    ref_gestor: string;
    tipo_documento: TipoDocumentoAcademico;
    origen?: OrigenDocumento;
    nombrePersonalizado?: string;
    injectQr?: boolean;
    qrPosition?: QrCornerPosition;
    evalUrl?: string;
    fecha_disponibilidad?: string | null;
}

export class TemplateService {
    // 1. Compila el JSON del documento a un Blob PDF utilizando @react-pdf/renderer (diferido)
    static async compileToBlob(documentoJson: DocumentoPlantillaJSON): Promise<Blob> {
        const [{ pdf }, { DocumentoPdfRenderer }] = await Promise.all([
            import('@react-pdf/renderer'),
            import('../components/docente/plantillas/pdf/DocumentoPdfRenderer'),
        ]);
        const docElement = React.createElement(DocumentoPdfRenderer, { data: documentoJson });
        const blob = await pdf(docElement).toBlob();
        return blob;
    }

    // 2. Guarda o actualiza el documento generado por plantilla
    static async saveTemplateDocument(params: SaveTemplateParams): Promise<Archivo> {
        // Compilar a Blob en memoria
        const baseBlob = await this.compileToBlob(params.documentoJson);
        const rawBuffer = await baseBlob.arrayBuffer();

        const timestamp = Date.now();
        const baseName = (params.nombrePersonalizado?.trim() || params.documentoJson.titulo_documento || 'documento')
            .replace(/[^a-zA-Z0-9.-]/g, '_');

        const storagePath = `evaluaciones/${params.ref_evaluacion}/${timestamp}_${baseName}.pdf`;
        const rawStoragePath = storagePath.replace(/(\.pdf)$/i, '_raw.pdf');

        let fileToUpload: Uint8Array = new Uint8Array(rawBuffer);
        const willInjectQr = !!params.injectQr && !!params.evalUrl;

        // Guardar copia limpia de respaldo
        await supabase.storage
            .from(BUCKET_NAME)
            .upload(rawStoragePath, rawBuffer, {
                contentType: 'application/pdf',
                upsert: true,
            });

        if (willInjectQr) {
            const { QrPdfService } = await import('./QrPdfService');
            fileToUpload = await QrPdfService.injectQrToPdf(rawBuffer, params.evalUrl!, {
                position: params.qrPosition || 'TOP_RIGHT',
            });
        }

        // Subir binario activo a Supabase Storage
        const { error: uploadError } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(storagePath, fileToUpload, {
                contentType: 'application/pdf',
                cacheControl: '3600',
                upsert: true,
            });

        if (uploadError) {
            throw new Error(`Error al subir el PDF a Storage: ${uploadError.message}`);
        }

        let finalName = (params.nombrePersonalizado?.trim() || params.documentoJson.titulo_documento || 'Documento');
        if (!finalName.toLowerCase().endsWith('.pdf')) {
            finalName += '.pdf';
        }

        if (params.archivoId) {
            // Actualizar registro existente
            const { data, error: updateError } = await supabase
                .from('tabla_archivo')
                .update({
                    nombre: finalName,
                    storage_path: storagePath,
                    tipo_documento: params.tipo_documento,
                    datos_plantilla: params.documentoJson,
                    qr_inyectado: willInjectQr,
                    fecha_disponibilidad: params.fecha_disponibilidad || null,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', params.archivoId)
                .select(`
                    *,
                    gestor:tabla_usuario!fk_archivo_gestor(*)
                `)
                .single();

            if (updateError) {
                throw new Error(`Error al actualizar registro de plantilla: ${updateError.message}`);
            }

            return data as Archivo;
        } else {
            // Insertar nuevo archivo
            const { data, error: insertError } = await supabase
                .from('tabla_archivo')
                .insert({
                    ref_evaluacion: params.ref_evaluacion,
                    ref_gestor: params.ref_gestor,
                    nombre: finalName,
                    tipo_mime: 'application/pdf',
                    storage_path: storagePath,
                    tipo_documento: params.tipo_documento,
                    origen: params.origen || 'PLANTILLA',
                    qr_inyectado: willInjectQr,
                    fecha_disponibilidad: params.fecha_disponibilidad || null,
                    datos_plantilla: params.documentoJson,
                })
                .select(`
                    *,
                    gestor:tabla_usuario!fk_archivo_gestor(*)
                `)
                .single();

            if (insertError) {
                await supabase.storage.from(BUCKET_NAME).remove([storagePath, rawStoragePath]);
                throw new Error(`Error al registrar plantilla en base de datos: ${insertError.message}`);
            }

            return data as Archivo;
        }
    }

    // 3. Obtiene el borrador y metadatos de un archivo de plantilla existente
    static async getTemplateDraft(archivoId: string): Promise<{ archivo: Archivo; draft: DocumentoPlantillaJSON | null }> {
        const { data, error } = await supabase
            .from('tabla_archivo')
            .select(`
                *,
                gestor:tabla_usuario!fk_archivo_gestor(*)
            `)
            .eq('id', archivoId)
            .single();

        if (error || !data) {
            throw new Error(`No se encontró el archivo: ${error?.message || 'ID inexistente'}`);
        }

        const draft = data.datos_plantilla as DocumentoPlantillaJSON | null;
        return {
            archivo: data as Archivo,
            draft,
        };
    }
}
