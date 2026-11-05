import { describe, it, expect } from 'vitest';
import { resolveFileType, getFormatBadgeInfo } from '../components/archivos/viewer/fileViewerUtils';
import type { Archivo } from '../core/types/database.types';

describe('fileViewerUtils - resolveFileType', () => {
    const baseFile: Archivo = {
        id: 'file-123',
        ref_evaluacion: 'eval-1',
        ref_gestor: 'user-1',
        nombre: 'guia_ejercicios.pdf',
        tipo_mime: 'application/pdf',
        storage_path: 'eval-1/file-123.pdf',
        tipo_documento: 'INSTRUMENTO',
        origen: 'SUBIDO',
        qr_inyectado: false,
        fecha_disponibilidad: null,
        estado_visibilidad: 'VISIBLE',
        es_destacado: false,
        datos_plantilla: null,
        es_contexto_ia: false,
        estado_indexacion: 'NOT_INDEXED',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
    };

    it('debe resolver un PDF estándar', () => {
        const resolution = resolveFileType(baseFile);
        expect(resolution.type).toBe('pdf');
        expect(resolution.mime).toBe('application/pdf');
        expect(resolution.url).toBe('/api/archivos/file-123');
        expect(resolution.isExternal).toBe(false);
    });

    it('debe respetar apiEndpoint personalizado para docentes', () => {
        const resolution = resolveFileType(baseFile, '/api/docente/archivos');
        expect(resolution.url).toBe('/api/docente/archivos/file-123');
    });

    it('debe resolver imágenes por MIME o extensión', () => {
        const imgFile: Archivo = {
            ...baseFile,
            id: 'file-img-1',
            nombre: 'esquema_red.png',
            tipo_mime: 'image/png',
            storage_path: 'eval-1/img.png',
        };
        const res = resolveFileType(imgFile);
        expect(res.type).toBe('image');
        expect(res.isExternal).toBe(false);
    });

    it('debe resolver videos locales por MIME o extensión', () => {
        const videoFile: Archivo = {
            ...baseFile,
            id: 'file-vid-1',
            nombre: 'demostracion.mp4',
            tipo_mime: 'video/mp4',
            storage_path: 'eval-1/vid.mp4',
        };
        const res = resolveFileType(videoFile);
        expect(res.type).toBe('video');
        expect(res.isExternal).toBe(false);
    });

    it('debe resolver audios nativos por MIME o extensión', () => {
        const audioFile: Archivo = {
            ...baseFile,
            id: 'file-aud-1',
            nombre: 'audio_explicativo.mp3',
            tipo_mime: 'audio/mpeg',
            storage_path: 'eval-1/aud.mp3',
        };
        const res = resolveFileType(audioFile);
        expect(res.type).toBe('audio');
        expect(res.isExternal).toBe(false);
    });

    it('debe detectar enlaces externos a YouTube y generar URL embed limpia', () => {
        const ytFile: Archivo = {
            ...baseFile,
            id: 'file-yt-1',
            nombre: 'Clase Magistral de Algoritmos',
            tipo_mime: 'video/youtube',
            storage_path: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        };
        const res = resolveFileType(ytFile);
        expect(res.type).toBe('external-video');
        expect(res.isExternal).toBe(true);
        expect(res.externalEmbedUrl).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1');
    });

    it('debe detectar enlaces externos a Vimeo y generar URL embed limpia', () => {
        const vimeoFile: Archivo = {
            ...baseFile,
            id: 'file-vimeo-1',
            nombre: 'Tutorial Vimeo',
            tipo_mime: 'video/vimeo',
            storage_path: 'https://vimeo.com/76979871',
        };
        const res = resolveFileType(vimeoFile);
        expect(res.type).toBe('external-video');
        expect(res.isExternal).toBe(true);
        expect(res.externalEmbedUrl).toBe('https://player.vimeo.com/video/76979871');
    });

    it('debe enviar a fallback archivos no soportados en navegador (e.g. .docx o .zip)', () => {
        const zipFile: Archivo = {
            ...baseFile,
            id: 'file-zip-1',
            nombre: 'codigo_fuente.zip',
            tipo_mime: 'application/zip',
            storage_path: 'eval-1/code.zip',
        };
        const res = resolveFileType(zipFile);
        expect(res.type).toBe('fallback');
        expect(res.isExternal).toBe(false);
    });

    it('debe proporcionar badge coherente según el tipo', () => {
        expect(getFormatBadgeInfo('pdf').label).toBe('PDF');
        expect(getFormatBadgeInfo('image').label).toBe('IMAGEN');
        expect(getFormatBadgeInfo('video').label).toBe('VIDEO');
        expect(getFormatBadgeInfo('audio').label).toBe('AUDIO');
        expect(getFormatBadgeInfo('external-video').label).toBe('VIDEO WEB');
        expect(getFormatBadgeInfo('fallback', 'application/zip').label).toBe('ZIP');
        expect(getFormatBadgeInfo('fallback', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'guia.docx').label).toBe('WORD');
        expect(getFormatBadgeInfo('fallback', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'clase.pptx').label).toBe('PPTX');
        expect(getFormatBadgeInfo('fallback', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'datos.xlsx').label).toBe('EXCEL');
        expect(getFormatBadgeInfo('fallback', 'text/x-python', 'script.py').label).toBe('CÓDIGO');
        expect(getFormatBadgeInfo('fallback', 'text/plain', 'notas.txt').label).toBe('TEXTO');
    });
});
