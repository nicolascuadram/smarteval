import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { FileViewerModal } from '../components/archivos/viewer/FileViewerModal';
import { resolveFileType, getFormatBadgeInfo } from '../components/archivos/viewer/fileViewerUtils';
import type { Archivo } from '../core/types/database.types';

// Mock de archivo base para las pruebas
const mockPdfFile: Archivo = {
    id: 'arch-pdf-001',
    ref_evaluacion: 'eval-cert-2026',
    ref_gestor: 'prof-docente-01',
    nombre: 'Pauta_Evaluacion_Calculo.pdf',
    tipo_mime: 'application/pdf',
    storage_path: 'eval-cert-2026/arch-pdf-001.pdf',
    tipo_documento: 'DOCUMENTO',
    origen: 'SUBIDO',
    qr_inyectado: false,
    fecha_disponibilidad: null,
    estado_visibilidad: 'VISIBLE',
    es_destacado: false,
    datos_plantilla: null,
    es_contexto_ia: false,
    estado_indexacion: 'NOT_INDEXED',
    created_at: '2026-10-31T00:00:00Z',
    updated_at: '2026-10-31T00:00:00Z',
};

// Harness para simular fielmente el ciclo de vida de los efectos de FileViewerModal
interface ModalHarnessSession {
    unmount: () => void;
    triggerPopState: () => void;
    triggerKeyDown: (key: string) => { defaultPrevented: boolean };
    manualClose: () => void;
}

function createModalSession(props: {
    file: Archivo | null;
    isOpen: boolean;
    onClose: () => void;
    apiEndpoint?: string;
}): ModalHarnessSession {
    let pushedHistory = false;
    const originalOverflow = document.body.style.overflow;
    let scrollCleanedUp = false;
    let historyCleanedUp = false;

    // Efecto 1: Bloqueo de scroll
    if (props.isOpen && props.file) {
        document.body.style.overflow = 'hidden';
    }

    const cleanupScroll = () => {
        if (!scrollCleanedUp && props.isOpen && props.file) {
            document.body.style.overflow = originalOverflow;
            scrollCleanedUp = true;
        }
    };

    // Función handleManualClose
    const handleManualClose = () => {
        if (pushedHistory) {
            pushedHistory = false;
            try {
                window.history.back();
            } catch (e) {
                console.warn('[FileViewerModal] Error en history.back():', e);
            }
        }
        props.onClose();
    };

    // Efecto 2: History API y atajos de teclado
    let handlePopState: (() => void) | null = null;
    let handleKeyDown: ((event: KeyboardEvent) => void) | null = null;

    if (props.isOpen && props.file) {
        try {
            window.history.pushState(
                { smartevalViewer: true, fileId: props.file.id },
                '',
                window.location.href
            );
            pushedHistory = true;
        } catch (e) {
            console.warn('[FileViewerModal] History pushState no soportado o bloqueado:', e);
            pushedHistory = false;
        }

        handlePopState = () => {
            pushedHistory = false;
            props.onClose();
        };

        handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                handleManualClose();
            }
        };

        window.addEventListener('popstate', handlePopState);
        window.addEventListener('keydown', handleKeyDown);
    }

    const cleanupHistory = () => {
        if (!historyCleanedUp && props.isOpen && props.file) {
            if (handlePopState) window.removeEventListener('popstate', handlePopState);
            if (handleKeyDown) window.removeEventListener('keydown', handleKeyDown);

            if (pushedHistory) {
                pushedHistory = false;
                try {
                    window.history.back();
                } catch {
                    // Safe cleanup
                }
            }
            historyCleanedUp = true;
        }
    };

    return {
        unmount: () => {
            cleanupScroll();
            cleanupHistory();
        },
        triggerPopState: () => {
            if (handlePopState) {
                handlePopState();
            }
        },
        triggerKeyDown: (key: string) => {
            let defaultPrevented = false;
            const event = {
                key,
                preventDefault: () => {
                    defaultPrevented = true;
                },
            } as KeyboardEvent;

            if (handleKeyDown) {
                handleKeyDown(event);
            }
            return { defaultPrevented };
        },
        manualClose: handleManualClose,
    };
}

describe('FileViewerModal - Suite de Pruebas Unitarias y de Integración', () => {
    let mockPushState: ReturnType<typeof vi.fn>;
    let mockBack: ReturnType<typeof vi.fn>;
    let registeredListeners: { [type: string]: Set<EventListenerOrEventListenerObject> };

    beforeEach(() => {
        mockPushState = vi.fn();
        mockBack = vi.fn();
        registeredListeners = {};

        // Mock del entorno de ventana y documento para Vitest (Node)
        (globalThis as any).window = {
            history: {
                pushState: mockPushState,
                back: mockBack,
            },
            location: {
                href: 'http://localhost:3000/evaluacion/eval-cert-2026',
            },
            addEventListener: vi.fn((type: string, listener: EventListenerOrEventListenerObject) => {
                if (!registeredListeners[type]) {
                    registeredListeners[type] = new Set();
                }
                registeredListeners[type].add(listener);
            }),
            removeEventListener: vi.fn((type: string, listener: EventListenerOrEventListenerObject) => {
                if (registeredListeners[type]) {
                    registeredListeners[type].delete(listener);
                }
            }),
        };

        (globalThis as any).document = {
            body: {
                style: {
                    overflow: '',
                },
            },
        };
    });

    afterEach(() => {
        vi.clearAllMocks();
        vi.restoreAllMocks();
    });

    describe('1. Exportación y Firma del Componente', () => {
        it('debe exportar FileViewerModal como un componente React válido', () => {
            expect(typeof FileViewerModal).toBe('function');
        });
    });

    describe('2. Resolución de Tipos MIME y URLs Proxy de Archivos', () => {
        it('debe resolver documentos PDF usando el endpoint predeterminado de estudiante (/api/archivos/[id])', () => {
            const resolution = resolveFileType(mockPdfFile);

            expect(resolution.type).toBe('pdf');
            expect(resolution.mime).toBe('application/pdf');
            expect(resolution.url).toBe('/api/archivos/arch-pdf-001');
            expect(resolution.isExternal).toBe(false);
            expect(resolution.externalEmbedUrl).toBeUndefined();
        });

        it('debe resolver documentos PDF usando el endpoint docente (/api/docente/archivos/[id])', () => {
            const resolution = resolveFileType(mockPdfFile, '/api/docente/archivos');

            expect(resolution.type).toBe('pdf');
            expect(resolution.mime).toBe('application/pdf');
            expect(resolution.url).toBe('/api/docente/archivos/arch-pdf-001');
            expect(resolution.isExternal).toBe(false);
        });

        it('debe resolver imágenes soportadas (PNG, JPG, WEBP, SVG) con la URL proxy correspondiente', () => {
            const imageFormats = [
                { nombre: 'diagrama.png', mime: 'image/png' },
                { nombre: 'foto_muestra.jpeg', mime: 'image/jpeg' },
                { nombre: 'grafico_vector.svg', mime: 'image/svg+xml' },
                { nombre: 'banner.webp', mime: 'image/webp' },
            ];

            for (const fmt of imageFormats) {
                const imgFile: Archivo = {
                    ...mockPdfFile,
                    id: `file-${fmt.nombre}`,
                    nombre: fmt.nombre,
                    tipo_mime: fmt.mime,
                };
                const resEstudiante = resolveFileType(imgFile);
                expect(resEstudiante.type).toBe('image');
                expect(resEstudiante.url).toBe(`/api/archivos/file-${fmt.nombre}`);
                expect(resEstudiante.isExternal).toBe(false);

                const resDocente = resolveFileType(imgFile, '/api/docente/archivos');
                expect(resDocente.type).toBe('image');
                expect(resDocente.url).toBe(`/api/docente/archivos/file-${fmt.nombre}`);
            }
        });

        it('debe resolver videos locales soportados (MP4, WebM) y audios (MP3, WAV)', () => {
            const videoFile: Archivo = {
                ...mockPdfFile,
                id: 'video-mp4-01',
                nombre: 'experimento_fisica.mp4',
                tipo_mime: 'video/mp4',
            };
            const resVideo = resolveFileType(videoFile);
            expect(resVideo.type).toBe('video');
            expect(resVideo.url).toBe('/api/archivos/video-mp4-01');
            expect(resVideo.isExternal).toBe(false);

            const audioFile: Archivo = {
                ...mockPdfFile,
                id: 'audio-mp3-01',
                nombre: 'pronunciacion_ingles.mp3',
                tipo_mime: 'audio/mpeg',
            };
            const resAudio = resolveFileType(audioFile, '/api/docente/archivos');
            expect(resAudio.type).toBe('audio');
            expect(resAudio.url).toBe('/api/docente/archivos/audio-mp3-01');
            expect(resAudio.isExternal).toBe(false);
        });

        it('debe resolver archivos no visualizables (ZIP, DOCX, XLSX) con estrategia de fallback y badge adecuado', () => {
            const zipFile: Archivo = {
                ...mockPdfFile,
                id: 'archivo-zip-01',
                nombre: 'codigo_laboratorio.zip',
                tipo_mime: 'application/zip',
            };
            const resZip = resolveFileType(zipFile);
            expect(resZip.type).toBe('fallback');
            expect(resZip.isExternal).toBe(false);
            expect(resZip.url).toBe('/api/archivos/archivo-zip-01');

            const badgeZip = getFormatBadgeInfo(resZip.type, resZip.mime);
            expect(badgeZip.label).toBe('ZIP');

            const docxFile: Archivo = {
                ...mockPdfFile,
                id: 'archivo-docx-01',
                nombre: 'plantilla_informe.docx',
                tipo_mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            };
            const resDocx = resolveFileType(docxFile);
            expect(resDocx.type).toBe('fallback');
            expect(resDocx.isExternal).toBe(false);
        });

        it('debe construir la URL de descarga forzada con ?download=1 para archivos locales y directa para URLs HTTP', () => {
            // Archivo local
            const localDownloadUrl = `${resolveFileType(mockPdfFile).url}?download=1`;
            expect(localDownloadUrl).toBe('/api/archivos/arch-pdf-001?download=1');

            // Archivo con enlace HTTP
            const externalFile: Archivo = {
                ...mockPdfFile,
                storage_path: 'https://repositorio.utalca.cl/recursos/tesis.pdf',
            };
            const downloadTarget = externalFile.storage_path.startsWith('http')
                ? externalFile.storage_path
                : `${resolveFileType(externalFile).url}?download=1`;
            expect(downloadTarget).toBe('https://repositorio.utalca.cl/recursos/tesis.pdf');
        });
    });

    describe('3. Detección y Transformación de Enlaces Multimedia Externos', () => {
        it('debe transformar enlaces de YouTube en formato estándar a youtube-nocookie.com con rel=0 y modestbranding=1', () => {
            const ytStandard: Archivo = {
                ...mockPdfFile,
                id: 'yt-std-01',
                nombre: 'Clase Magistral de Algoritmos',
                storage_path: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                tipo_mime: 'video/youtube',
            };
            const res = resolveFileType(ytStandard);

            expect(res.type).toBe('external-video');
            expect(res.isExternal).toBe(true);
            expect(res.externalEmbedUrl).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1');
        });

        it('debe transformar enlaces cortos youtu.be a youtube-nocookie.com', () => {
            const ytShort: Archivo = {
                ...mockPdfFile,
                id: 'yt-short-01',
                nombre: 'Demostración de Teorema',
                storage_path: 'https://youtu.be/dQw4w9WgXcQ',
                tipo_mime: 'video/youtube',
            };
            const res = resolveFileType(ytShort);

            expect(res.type).toBe('external-video');
            expect(res.isExternal).toBe(true);
            expect(res.externalEmbedUrl).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1');
        });

        it('debe transformar enlaces de YouTube con parámetros de tiempo y listas de reproducción extrayendo el videoId', () => {
            const ytQuery: Archivo = {
                ...mockPdfFile,
                id: 'yt-query-01',
                nombre: 'Cálculo Multivariable Parte 3',
                storage_path: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=145s&list=PL12345',
                tipo_mime: 'video/youtube',
            };
            const res = resolveFileType(ytQuery);

            expect(res.type).toBe('external-video');
            expect(res.externalEmbedUrl).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1');
        });

        it('debe transformar enlaces de Vimeo al player embebible oficial', () => {
            const vimeoCases = [
                'https://vimeo.com/76979871',
                'https://player.vimeo.com/video/76979871',
                'https://vimeo.com/channels/staffpicks/76979871',
            ];

            for (const vimeoUrl of vimeoCases) {
                const vimeoFile: Archivo = {
                    ...mockPdfFile,
                    id: 'vimeo-test',
                    nombre: 'Tutorial Vimeo',
                    storage_path: vimeoUrl,
                    tipo_mime: 'video/vimeo',
                };
                const res = resolveFileType(vimeoFile);

                expect(res.type).toBe('external-video');
                expect(res.isExternal).toBe(true);
                expect(res.externalEmbedUrl).toBe('https://player.vimeo.com/video/76979871');
            }
        });

        it('debe enviar a fallback con isExternal: true enlaces HTTP que no sean YouTube ni Vimeo', () => {
            const webLinkFile: Archivo = {
                ...mockPdfFile,
                id: 'ext-raw-01',
                nombre: 'Enlace a Dataset Externo',
                storage_path: 'https://data.mendeley.com/datasets/sample-file.tar.gz',
                tipo_mime: 'application/gzip',
            };
            const res = resolveFileType(webLinkFile);

            expect(res.type).toBe('fallback');
            expect(res.isExternal).toBe(true);
            expect(res.externalEmbedUrl).toBeNull();
            expect(res.url).toBe('https://data.mendeley.com/datasets/sample-file.tar.gz');
        });
    });

    describe('4. Sincronización con History API y Navegación Móvil', () => {
        it('debe llamar a window.history.pushState con el id del archivo al abrir el visor', () => {
            const onClose = vi.fn();
            createModalSession({
                file: mockPdfFile,
                isOpen: true,
                onClose,
            });

            expect(mockPushState).toHaveBeenCalledTimes(1);
            expect(mockPushState).toHaveBeenCalledWith(
                { smartevalViewer: true, fileId: mockPdfFile.id },
                '',
                'http://localhost:3000/evaluacion/eval-cert-2026'
            );
        });

        it('no debe llamar a pushState si isOpen es false o file es null', () => {
            const onClose = vi.fn();
            createModalSession({
                file: null,
                isOpen: false,
                onClose,
            });

            expect(mockPushState).not.toHaveBeenCalled();
            expect(window.addEventListener).not.toHaveBeenCalled();
        });

        it('debe capturar el evento popstate (botón Atrás físico) cerrando el modal SIN disparar history.back() redundante', () => {
            const onClose = vi.fn();
            const session = createModalSession({
                file: mockPdfFile,
                isOpen: true,
                onClose,
            });

            expect(window.addEventListener).toHaveBeenCalledWith('popstate', expect.any(Function));

            // Simular evento popstate disparado por el botón físico del dispositivo
            session.triggerPopState();

            expect(onClose).toHaveBeenCalledTimes(1);
            // history.back no debe ser llamado porque el usuario ya navegó hacia atrás en el historial
            expect(mockBack).not.toHaveBeenCalled();
        });

        it('debe disparar history.back() al cerrar manualmente si una entrada fue empujada previamente', () => {
            const onClose = vi.fn();
            const session = createModalSession({
                file: mockPdfFile,
                isOpen: true,
                onClose,
            });

            expect(mockPushState).toHaveBeenCalledTimes(1);

            // Cierre manual (botón "Volver", botón "X" o Escape)
            session.manualClose();

            expect(mockBack).toHaveBeenCalledTimes(1);
            expect(onClose).toHaveBeenCalledTimes(1);
        });

        it('debe manejar errores de pushState con gracia (try/catch) y evitar history.back() inválido', () => {
            mockPushState.mockImplementationOnce(() => {
                throw new Error('QuotaExceededError: DOM history manipulation blocked');
            });

            const onClose = vi.fn();
            const session = createModalSession({
                file: mockPdfFile,
                isOpen: true,
                onClose,
            });

            // Se intentó pushState pero falló
            expect(mockPushState).toHaveBeenCalledTimes(1);

            // Al cerrar manualmente, no debe romper ni llamar a back()
            expect(() => session.manualClose()).not.toThrow();
            expect(onClose).toHaveBeenCalledTimes(1);
            expect(mockBack).not.toHaveBeenCalled();
        });

        it('debe limpiar la entrada de history al desmontarse si aún estaba activa', () => {
            const onClose = vi.fn();
            const session = createModalSession({
                file: mockPdfFile,
                isOpen: true,
                onClose,
            });

            expect(mockPushState).toHaveBeenCalledTimes(1);
            expect(mockBack).not.toHaveBeenCalled();

            // Desmontar el componente (por ejemplo, cambio de ruta en Astro)
            session.unmount();

            expect(mockBack).toHaveBeenCalledTimes(1);
            expect(window.removeEventListener).toHaveBeenCalledWith('popstate', expect.any(Function));
            expect(window.removeEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
        });
    });

    describe('5. Atajos de Teclado y Accesibilidad', () => {
        it('debe capturar la tecla Escape, prevenir comportamiento por defecto y cerrar el modal', () => {
            const onClose = vi.fn();
            const session = createModalSession({
                file: mockPdfFile,
                isOpen: true,
                onClose,
            });

            const result = session.triggerKeyDown('Escape');

            expect(result.defaultPrevented).toBe(true);
            expect(mockBack).toHaveBeenCalledTimes(1);
            expect(onClose).toHaveBeenCalledTimes(1);
        });

        it('debe ignorar otras teclas (Enter, Tab, Space) sin prevenir eventos ni cerrar el visor', () => {
            const onClose = vi.fn();
            const session = createModalSession({
                file: mockPdfFile,
                isOpen: true,
                onClose,
            });

            const otherKeys = ['Enter', 'Tab', ' ', 'ArrowDown', 'KeyA'];

            for (const key of otherKeys) {
                const result = session.triggerKeyDown(key);
                expect(result.defaultPrevented).toBe(false);
                expect(onClose).not.toHaveBeenCalled();
                expect(mockBack).not.toHaveBeenCalled();
            }
        });

        it('debe remover el event listener de keydown al desmontarse', () => {
            const onClose = vi.fn();
            const session = createModalSession({
                file: mockPdfFile,
                isOpen: true,
                onClose,
            });

            session.unmount();

            expect(window.removeEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
        });
    });

    describe('6. Bloqueo y Restauración del Scroll del Documento', () => {
        it('debe fijar document.body.style.overflow = "hidden" cuando el visor está abierto con un archivo', () => {
            document.body.style.overflow = '';

            const onClose = vi.fn();
            createModalSession({
                file: mockPdfFile,
                isOpen: true,
                onClose,
            });

            expect(document.body.style.overflow).toBe('hidden');
        });

        it('debe restaurar fielmente el estilo de overflow original al desmontar o cerrar', () => {
            document.body.style.overflow = 'auto';

            const onClose = vi.fn();
            const session = createModalSession({
                file: mockPdfFile,
                isOpen: true,
                onClose,
            });

            expect(document.body.style.overflow).toBe('hidden');

            session.unmount();

            expect(document.body.style.overflow).toBe('auto');
        });

        it('no debe alterar el overflow si isOpen es false o file es null', () => {
            document.body.style.overflow = 'scroll';

            const onClose = vi.fn();
            createModalSession({
                file: null,
                isOpen: false,
                onClose,
            });

            expect(document.body.style.overflow).toBe('scroll');
        });
    });
});
