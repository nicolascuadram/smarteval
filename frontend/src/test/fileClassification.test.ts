import { describe, it, expect } from 'vitest';
import { getFileCategory, isIndexableFileType } from '../core/utils/fileClassification';

describe('fileClassification', () => {
    describe('getFileCategory', () => {
        it('debe clasificar archivos PDF correctamente', () => {
            expect(getFileCategory('evaluacion.pdf')).toBe('pdf');
            expect(getFileCategory('CERTAMEN.PDF')).toBe('pdf');
            expect(getFileCategory('documento', 'application/pdf')).toBe('pdf');
        });

        it('debe clasificar documentos Word', () => {
            expect(getFileCategory('guia.docx')).toBe('document');
            expect(getFileCategory('taller.doc')).toBe('document');
            expect(getFileCategory('archivo', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe('document');
        });

        it('debe clasificar presentaciones PowerPoint', () => {
            expect(getFileCategory('clase_01.pptx')).toBe('presentation');
            expect(getFileCategory('DIAPOSITIVAS.PPT')).toBe('presentation');
            expect(getFileCategory('charla', 'application/vnd.openxmlformats-officedocument.presentationml.presentation')).toBe('presentation');
        });

        it('debe clasificar hojas de cálculo Excel', () => {
            expect(getFileCategory('calificaciones.xlsx')).toBe('spreadsheet');
            expect(getFileCategory('planilla.xls')).toBe('spreadsheet');
            expect(getFileCategory('datos', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe('spreadsheet');
        });

        it('debe clasificar archivos de código fuente y scripts', () => {
            expect(getFileCategory('algoritmo.py')).toBe('code');
            expect(getFileCategory('Main.java')).toBe('code');
            expect(getFileCategory('solution.cpp')).toBe('code');
            expect(getFileCategory('script.ts')).toBe('code');
            expect(getFileCategory('database.sql')).toBe('code');
            expect(getFileCategory('config.json')).toBe('code');
            expect(getFileCategory('style.css')).toBe('code');
        });

        it('debe clasificar archivos de texto plano y markdown', () => {
            expect(getFileCategory('notas.txt')).toBe('text');
            expect(getFileCategory('README.md')).toBe('text');
            expect(getFileCategory('datos.csv')).toBe('text');
            expect(getFileCategory('log', 'text/plain')).toBe('text');
        });

        it('debe clasificar imágenes', () => {
            expect(getFileCategory('diagrama.png')).toBe('image');
            expect(getFileCategory('foto.jpg')).toBe('image');
            expect(getFileCategory('esquema.webp')).toBe('image');
            expect(getFileCategory('grafico', 'image/jpeg')).toBe('image');
        });

        it('debe clasificar archivos multimedia de audio y video', () => {
            expect(getFileCategory('audio.mp3')).toBe('media');
            expect(getFileCategory('clase.mp4')).toBe('media');
            expect(getFileCategory('video', 'video/mp4')).toBe('media');
            expect(getFileCategory('grabacion', 'audio/mpeg')).toBe('media');
            expect(getFileCategory('video web', 'video/youtube')).toBe('media');
        });

        it('debe clasificar archivos comprimidos', () => {
            expect(getFileCategory('proyecto.zip')).toBe('archive');
            expect(getFileCategory('respaldo.rar')).toBe('archive');
            expect(getFileCategory('codigo.tar.gz')).toBe('archive');
            expect(getFileCategory('archivo', 'application/zip')).toBe('archive');
        });

        it('debe clasificar ejecutables u otros binarios como other', () => {
            expect(getFileCategory('setup.exe')).toBe('other');
            expect(getFileCategory('libreria.dll')).toBe('other');
            expect(getFileCategory('firmware.bin')).toBe('other');
            expect(getFileCategory('sin_extension')).toBe('other');
        });
    });

    describe('isIndexableFileType', () => {
        it('debe retornar true para formatos indexables para RAG', () => {
            expect(isIndexableFileType({ nombre: 'pauta.pdf', tipo_mime: 'application/pdf' })).toBe(true);
            expect(isIndexableFileType({ nombre: 'apuntes.docx' })).toBe(true);
            expect(isIndexableFileType({ nombre: 'clase.pptx' })).toBe(true);
            expect(isIndexableFileType({ nombre: 'matriz.xlsx' })).toBe(true);
            expect(isIndexableFileType({ nombre: 'solucion.py' })).toBe(true);
            expect(isIndexableFileType({ nombre: 'esquema.sql' })).toBe(true);
            expect(isIndexableFileType({ nombre: 'notas.txt' })).toBe(true);
            expect(isIndexableFileType({ nombre: 'guia.md' })).toBe(true);
            expect(isIndexableFileType({ nombre: 'figura.png', tipo_mime: 'image/png' })).toBe(true);
        });

        it('debe retornar false para audios y videos locales', () => {
            expect(isIndexableFileType({ nombre: 'clase_grabada.mp3', tipo_mime: 'audio/mpeg' })).toBe(false);
            expect(isIndexableFileType({ nombre: 'explicacion.wav', tipo_mime: 'audio/wav' })).toBe(false);
            expect(isIndexableFileType({ nombre: 'video_clase.mp4', tipo_mime: 'video/mp4' })).toBe(false);
        });

        it('debe retornar false para videos externos (YouTube / Vimeo)', () => {
            expect(isIndexableFileType({ nombre: 'Video YouTube', tipo_mime: 'video/youtube' })).toBe(false);
            expect(isIndexableFileType({ nombre: 'Video Vimeo', tipo_mime: 'video/vimeo' })).toBe(false);
        });

        it('debe retornar false para archivos comprimidos y binarios ejecutables', () => {
            expect(isIndexableFileType({ nombre: 'material.zip', tipo_mime: 'application/zip' })).toBe(false);
            expect(isIndexableFileType({ nombre: 'recursos.rar' })).toBe(false);
            expect(isIndexableFileType({ nombre: 'instalador.exe' })).toBe(false);
            expect(isIndexableFileType({ nombre: 'binario.bin' })).toBe(false);
            expect(isIndexableFileType({ nombre: 'sin_extension' })).toBe(false);
        });
    });
});
