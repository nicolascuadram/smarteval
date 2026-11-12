import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SelectorContextoApoyo } from '../components/ia/modals/SelectorContextoApoyo';
import type { Archivo } from '../core/types/database.types';

describe('SelectorContextoApoyo', () => {
    const mockFiles: Archivo[] = [
        {
            id: 'apoyo-pdf',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Diapositivas_Semana_1.pdf',
            tipo_mime: 'application/pdf',
            storage_path: 'eval-1/apoyo-1.pdf',
            tipo_documento: 'APOYO',
            origen: 'SUBIDO',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: true,
            estado_indexacion: 'SUCCESS',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
        {
            id: 'apoyo-docx',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Guia_Ejercicios.docx',
            tipo_mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            storage_path: 'eval-1/apoyo-2.docx',
            tipo_documento: 'APOYO',
            origen: 'SUBIDO',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: true,
            estado_indexacion: 'PROCESSING',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
        {
            id: 'apoyo-pptx',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Clase_Arboles.pptx',
            tipo_mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            storage_path: 'eval-1/apoyo-3.pptx',
            tipo_documento: 'APOYO',
            origen: 'SUBIDO',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: false,
            estado_indexacion: 'NOT_INDEXED',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
        {
            id: 'apoyo-xlsx',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Pauta_Puntajes.xlsx',
            tipo_mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            storage_path: 'eval-1/apoyo-4.xlsx',
            tipo_documento: 'APOYO',
            origen: 'SUBIDO',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: false,
            estado_indexacion: 'NOT_INDEXED',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
        {
            id: 'apoyo-code',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Solucion_Base.py',
            tipo_mime: 'text/x-python',
            storage_path: 'eval-1/apoyo-5.py',
            tipo_documento: 'APOYO',
            origen: 'SUBIDO',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: false,
            estado_indexacion: 'NOT_INDEXED',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
        {
            id: 'apoyo-md',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Teoremas.md',
            tipo_mime: 'text/markdown',
            storage_path: 'eval-1/apoyo-6.md',
            tipo_documento: 'APOYO',
            origen: 'SUBIDO',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: false,
            estado_indexacion: 'NOT_INDEXED',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
        // Archivos no indexables (deben ser omitidos)
        {
            id: 'apoyo-audio',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Grabacion_Catedra.mp3',
            tipo_mime: 'audio/mpeg',
            storage_path: 'eval-1/audio.mp3',
            tipo_documento: 'APOYO',
            origen: 'SUBIDO',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: false,
            estado_indexacion: 'NOT_INDEXED',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
        {
            id: 'apoyo-video',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Explicacion.mp4',
            tipo_mime: 'video/mp4',
            storage_path: 'eval-1/video.mp4',
            tipo_documento: 'APOYO',
            origen: 'SUBIDO',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: false,
            estado_indexacion: 'NOT_INDEXED',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
        {
            id: 'apoyo-zip',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Librerias.zip',
            tipo_mime: 'application/zip',
            storage_path: 'eval-1/lib.zip',
            tipo_documento: 'APOYO',
            origen: 'SUBIDO',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: false,
            estado_indexacion: 'NOT_INDEXED',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
        {
            id: 'video-youtube',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Video de Clases',
            tipo_mime: 'video/youtube',
            storage_path: 'https://youtube.com/...',
            tipo_documento: 'APOYO',
            origen: 'SUBIDO',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: false,
            estado_indexacion: 'NOT_INDEXED',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
        // Archivos que no son APOYO
        {
            id: 'doc-evaluacion',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Prueba_1.pdf',
            tipo_mime: 'application/pdf',
            storage_path: 'eval-1/doc-eval.pdf',
            tipo_documento: 'DOCUMENTO',
            origen: 'PLANTILLA',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: false,
            estado_indexacion: 'NOT_INDEXED',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
        {
            id: 'doc-rubrica',
            ref_evaluacion: 'eval-1',
            ref_gestor: 'prof-1',
            nombre: 'Rubrica_Oficial.pdf',
            tipo_mime: 'application/pdf',
            storage_path: 'eval-1/rubrica.pdf',
            tipo_documento: 'INSTRUMENTO',
            origen: 'IA',
            qr_inyectado: false,
            fecha_disponibilidad: null,
            estado_visibilidad: 'VISIBLE',
            es_destacado: false,
            datos_plantilla: null,
            es_contexto_ia: false,
            estado_indexacion: 'NOT_INDEXED',
            created_at: '2026-11-01T00:00:00Z',
            updated_at: '2026-11-01T00:00:00Z',
        },
    ];

    it('debe listar archivos indexables de tipo APOYO (PDF, DOCX, PPTX, XLSX, Código, MD)', () => {
        const html = renderToStaticMarkup(
            <SelectorContextoApoyo
                files={mockFiles}
                selectedIds={['apoyo-pdf']}
                onToggle={vi.fn()}
                onSelectAll={vi.fn()}
                onDeselectAll={vi.fn()}
            />
        );

        // Archivos de apoyo indexables deben aparecer
        expect(html).toContain('Diapositivas_Semana_1.pdf');
        expect(html).toContain('Guia_Ejercicios.docx');
        expect(html).toContain('Clase_Arboles.pptx');
        expect(html).toContain('Pauta_Puntajes.xlsx');
        expect(html).toContain('Solucion_Base.py');
        expect(html).toContain('Teoremas.md');

        // Documentos de evaluación, instrumentos, audios, videos y comprimidos NO deben aparecer
        expect(html).not.toContain('Prueba_1.pdf');
        expect(html).not.toContain('Rubrica_Oficial.pdf');
        expect(html).not.toContain('Grabacion_Catedra.mp3');
        expect(html).not.toContain('Explicacion.mp4');
        expect(html).not.toContain('Librerias.zip');
        expect(html).not.toContain('Video de Clases');
    });

    it('debe renderizar badges de indexación semánticos', () => {
        const html = renderToStaticMarkup(
            <SelectorContextoApoyo
                files={mockFiles}
                selectedIds={[]}
                onToggle={vi.fn()}
                onSelectAll={vi.fn()}
                onDeselectAll={vi.fn()}
            />
        );

        expect(html).toContain('Indexado');
        expect(html).toContain('Indexando');
        expect(html).toContain('Pendiente');
    });

    it('debe reflejar el modo autónomo cuando no hay documentos seleccionados', () => {
        const html = renderToStaticMarkup(
            <SelectorContextoApoyo
                files={mockFiles}
                selectedIds={[]}
                onToggle={vi.fn()}
                onSelectAll={vi.fn()}
                onDeselectAll={vi.fn()}
            />
        );

        expect(html).toContain('0 documentos de apoyo seleccionados');
        expect(html).toContain('Modo autónomo general sin material complementario');
    });

    it('debe reflejar el conteo de documentos seleccionados', () => {
        const html = renderToStaticMarkup(
            <SelectorContextoApoyo
                files={mockFiles}
                selectedIds={['apoyo-pdf', 'apoyo-docx']}
                onToggle={vi.fn()}
                onSelectAll={vi.fn()}
                onDeselectAll={vi.fn()}
            />
        );

        expect(html).toContain('2 documentos de apoyo seleccionados');
        expect(html).not.toContain('Modo autónomo general sin material complementario');
    });

    it('debe mostrar la tarjeta de estado vacío cuando no hay archivos de apoyo', () => {
        const html = renderToStaticMarkup(
            <SelectorContextoApoyo
                files={[]}
                selectedIds={[]}
                onToggle={vi.fn()}
                onSelectAll={vi.fn()}
                onDeselectAll={vi.fn()}
            />
        );

        expect(html).toContain('No hay documentos de apoyo disponibles en esta evaluación');
        expect(html).not.toContain('Seleccionar todos');
    });
});
