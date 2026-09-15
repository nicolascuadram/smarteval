import React, { useState, useEffect, useRef } from 'react';
import type {
    DocumentoPlantillaJSON,
    BloqueDocumento,
} from '../../../types/template.types';
import type { TipoDocumentoAcademico, QrCornerPosition, Archivo } from '../../../types/database.types';
import { TemplateService } from '../../../services/TemplateService';
import { loadUserProfile } from '../../../stores/authStore';
import { feedback } from '../../../utils/feedback';

// Bloques individuales
import { EncabezadoBloque } from './bloques/EncabezadoBloque';
import { DatosEstudianteBloque } from './bloques/DatosEstudianteBloque';
import { MetadatosActividadBloque } from './bloques/MetadatosActividadBloque';
import { InstruccionesBloque } from './bloques/InstruccionesBloque';
import { SeccionTituloBloque } from './bloques/SeccionTituloBloque';
import { ItemPreguntaBloque } from './bloques/ItemPreguntaBloque';
import { CodigoFuenteBloque } from './bloques/CodigoFuenteBloque';
import { ImagenFiguraBloque } from './bloques/ImagenFiguraBloque';
import { MatrizRubricaBloque } from './bloques/MatrizRubricaBloque';
import { TablaListaCotejoBloque } from './bloques/TablaListaCotejoBloque';
import { TextoLibreBloque } from './bloques/TextoLibreBloque';
import { AddBlockMenu } from './AddBlockMenu';
import { PdfViewerSkeleton } from './pdf/PdfViewerSkeleton';
import { UnsavedChangesModal } from './modals/UnsavedChangesModal';

// Carga perezosa del visor de PDF.js para no penalizar el bundle inicial
const PdfCanvasViewer = React.lazy(() =>
    import('./pdf/PdfCanvasViewer').then((m) => ({ default: m.PdfCanvasViewer }))
);
import { DraftRecoveryBanner } from './DraftRecoveryBanner';
import {
    saveLocalDraft,
    getLocalDraft,
    clearLocalDraft,
    formatDraftAge,
    type TemplateDraftPayload,
} from '../../../utils/templateDraftStorage';

// Iconos
import {
    ArrowLeftIcon,
    EyeIcon,
    DownloadIcon,
    CheckIcon,
    PDFIcon,
    SplitIcon,
    FileTextIcon,
} from '../../icons/react/Icons';

interface TemplateEditorProps {
    evalId: string;
    courseId: string;
    evalUrl: string;
    initialData: DocumentoPlantillaJSON;
    archivoId?: string;
    existingFile?: Archivo;
    courseName?: string;
}

// Función utilitaria para normalizar y serializar el estado del documento
const computeSnapshot = (t: string, doc: DocumentoPlantillaJSON): string => {
    return JSON.stringify({
        titulo: t.trim(),
        documento: {
            ...doc,
            titulo_documento: t.trim() || 'Documento de Evaluación',
        },
    });
};

export const TemplateEditor: React.FC<TemplateEditorProps> = ({
    evalId,
    courseId,
    evalUrl,
    initialData,
    archivoId,
    existingFile,
    courseName,
}) => {
    const [currentArchivoId, setCurrentArchivoId] = useState<string | undefined>(archivoId);
    const [documento, setDocumento] = useState<DocumentoPlantillaJSON>(initialData);
    const [titulo, setTitulo] = useState(initialData.titulo_documento || 'Documento de Evaluación');
    const [viewMode, setViewMode] = useState<'EDITOR' | 'SPLIT' | 'PREVIEW'>('SPLIT');
    const [saving, setSaving] = useState(false);
    const [isInitialSaving, setIsInitialSaving] = useState(!archivoId);
    const initialSaveExecutedRef = useRef(false);

    // Snapshot reactivo de la última versión guardada en el servidor
    const [lastSavedSnapshot, setLastSavedSnapshot] = useState<string>(() =>
        computeSnapshot(initialData.titulo_documento || 'Documento de Evaluación', initialData)
    );

    // Bandera para permitir la navegación programática sin interceptar
    const isNavigatingAwayRef = useRef<boolean>(false);

    // Detección en tiempo real de cambios no guardados (reactivo a cambios y a guardados)
    const isDirty = React.useMemo(() => {
        const currentSnapshot = computeSnapshot(titulo, documento);
        return currentSnapshot !== lastSavedSnapshot;
    }, [titulo, documento, lastSavedSnapshot]);

    // Modal de confirmación al salir
    const [showUnsavedModal, setShowUnsavedModal] = useState(false);
    const [pendingNavigationUrl, setPendingNavigationUrl] = useState<string | null>(null);

    // Borrador recuperable desde LocalStorage
    const [recoveredDraft, setRecoveredDraft] = useState<TemplateDraftPayload | null>(null);

    // Opciones de exportación
    const defaultTipoDoc: TipoDocumentoAcademico =
        initialData.tipo_plantilla === 'PRUEBA' ? 'DOCUMENTO' : 'INSTRUMENTO';
    const [tipoDoc, setTipoDoc] = useState<TipoDocumentoAcademico>(
        existingFile?.tipo_documento || defaultTipoDoc
    );
    const [injectQr, setInjectQr] = useState(existingFile?.qr_inyectado || false);
    const [qrPosition, setQrPosition] = useState<QrCornerPosition>('TOP_RIGHT');

    // Vista previa PDF
    const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const previewDebounceRef = useRef<NodeJS.Timeout | null>(null);

    // Generar vista previa en memoria
    const refreshPreview = async (docData: DocumentoPlantillaJSON) => {
        try {
            setPreviewLoading(true);
            const blob = await TemplateService.compileToBlob(docData);
            setPreviewBlob(blob);
            const url = URL.createObjectURL(blob);
            setPreviewUrl((prev) => {
                if (prev) URL.revokeObjectURL(prev);
                return url;
            });
        } catch (error) {
            console.error('Error al generar vista previa PDF:', error);
        } finally {
            setPreviewLoading(false);
        }
    };

    // Actualizar vista previa cuando cambian los datos (con debounce)
    useEffect(() => {
        if (viewMode === 'EDITOR') return;

        if (previewDebounceRef.current) {
            clearTimeout(previewDebounceRef.current);
        }

        previewDebounceRef.current = setTimeout(() => {
            refreshPreview(documento);
        }, 600);

        return () => {
            if (previewDebounceRef.current) clearTimeout(previewDebounceRef.current);
        };
    }, [documento, viewMode]);

    // Limpieza de ObjectURL al desmontar
    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    // 1. Auto-backup silencioso en LocalStorage (Debounce de 600ms al detectar cambios)
    const draftDebounceRef = useRef<NodeJS.Timeout | null>(null);
    useEffect(() => {
        if (!isDirty || isNavigatingAwayRef.current || isInitialSaving) return;

        if (draftDebounceRef.current) {
            clearTimeout(draftDebounceRef.current);
        }

        draftDebounceRef.current = setTimeout(() => {
            saveLocalDraft(evalId, currentArchivoId, {
                titulo,
                documento,
            });
        }, 600);

        return () => {
            if (draftDebounceRef.current) clearTimeout(draftDebounceRef.current);
        };
    }, [isDirty, titulo, documento, evalId, currentArchivoId]);

    // 2. Detección inicial de borrador recuperable al montar la vista
    useEffect(() => {
        const draft = getLocalDraft(evalId, currentArchivoId);
        if (!draft) return;

        const initialSnapshot = computeSnapshot(
            initialData.titulo_documento || 'Documento de Evaluación',
            initialData
        );
        const draftSnapshot = computeSnapshot(draft.titulo, draft.documento);

        if (draftSnapshot !== initialSnapshot) {
            setRecoveredDraft(draft);
        }
    }, [evalId, currentArchivoId, initialData]);

    const handleRestoreDraft = () => {
        if (!recoveredDraft) return;
        setDocumento(recoveredDraft.documento);
        setTitulo(recoveredDraft.titulo);
        setRecoveredDraft(null);
        feedback.success('Borrador restaurado', 'Se han cargado tus modificaciones previas no guardadas.');
    };

    const handleDiscardRecoveredDraft = () => {
        clearLocalDraft(evalId, currentArchivoId);
        setRecoveredDraft(null);
        feedback.info('Borrador descartado', 'Se mantendrá la versión oficial del documento.');
    };

    // 3. Interceptar cierre de pestaña o F5 (beforeunload del navegador)
    useEffect(() => {
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (isDirty && !isNavigatingAwayRef.current) {
                e.preventDefault();
                e.returnValue = '';
                return '';
            }
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [isDirty]);

    // 4. Interceptar navegaciones internas (Astro View Transitions: Sidebar, enlaces)
    useEffect(() => {
        const handleBeforePreparation = (e: any) => {
            if (isNavigatingAwayRef.current) return;

            if (isInitialSaving) {
                e.preventDefault();
                feedback.info('Guardando documento', 'Espera un momento mientras se completa la creación del archivo...');
                return;
            }

            if (isDirty) {
                e.preventDefault();
                const targetUrl = e.to?.href || e.to?.pathname || `/docente/curso/${courseId}/evaluacion/${evalId}`;
                setPendingNavigationUrl(targetUrl);
                setShowUnsavedModal(true);
            }
        };

        document.addEventListener('astro:before-preparation', handleBeforePreparation);
        return () => {
            document.removeEventListener('astro:before-preparation', handleBeforePreparation);
        };
    }, [isDirty, isInitialSaving, courseId, evalId]);

    // 5. Interceptar botón atrás del navegador (popstate)
    useEffect(() => {
        if (!isDirty && !isInitialSaving) return;

        window.history.pushState({ smartevalEditor: true }, '');

        const handlePopState = () => {
            if (isNavigatingAwayRef.current) return;

            if (isInitialSaving) {
                window.history.pushState({ smartevalEditor: true }, '');
                feedback.info('Guardando documento', 'Espera un momento mientras se completa la creación del archivo...');
                return;
            }

            if (isDirty) {
                window.history.pushState({ smartevalEditor: true }, '');
                setPendingNavigationUrl(`/docente/curso/${courseId}/evaluacion/${evalId}`);
                setShowUnsavedModal(true);
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => {
            window.removeEventListener('popstate', handlePopState);
        };
    }, [isDirty, isInitialSaving, courseId, evalId]);

    // Actualizar bloque específico
    const handleUpdateBlock = (index: number, updatedContent: any) => {
        const updatedBloques = [...documento.bloques];
        updatedBloques[index] = {
            ...updatedBloques[index],
            contenido: updatedContent,
        } as BloqueDocumento;

        setDocumento({ ...documento, bloques: updatedBloques });
    };

    // Salto de página antes
    const handleTogglePageBreak = (index: number) => {
        const updatedBloques = [...documento.bloques];
        const curr = !!updatedBloques[index].salto_pagina_antes;
        updatedBloques[index] = {
            ...updatedBloques[index],
            salto_pagina_antes: !curr,
        } as BloqueDocumento;

        setDocumento({ ...documento, bloques: updatedBloques });
    };

    // Mover bloque
    const handleMoveBlock = (index: number, direction: 'UP' | 'DOWN') => {
        const targetIndex = direction === 'UP' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= documento.bloques.length) return;

        const updated = [...documento.bloques];
        const [moved] = updated.splice(index, 1);
        updated.splice(targetIndex, 0, moved);

        setDocumento({ ...documento, bloques: updated });
    };

    // Duplicar bloque
    const handleDuplicateBlock = (index: number) => {
        const source = documento.bloques[index];
        const duplicate: BloqueDocumento = {
            ...JSON.parse(JSON.stringify(source)),
            id: 'dup_' + Math.random().toString(36).substring(2, 9),
        };

        const updated = [...documento.bloques];
        updated.splice(index + 1, 0, duplicate);
        setDocumento({ ...documento, bloques: updated });
    };

    // Eliminar bloque
    const handleDeleteBlock = (index: number) => {
        if (documento.bloques.length <= 1) {
            feedback.error('No permitido', 'El documento debe contener al menos un bloque.');
            return;
        }
        const updated = documento.bloques.filter((_, i) => i !== index);
        setDocumento({ ...documento, bloques: updated });
    };

    // Agregar nuevo bloque
    const handleAddBlock = (newBlock: BloqueDocumento) => {
        setDocumento({
            ...documento,
            bloques: [...documento.bloques, newBlock],
        });
    };

    // Ejecutar guardado en Supabase (retorna el archivo guardado)
    const performSave = async () => {
        const profile = await loadUserProfile();
        if (!profile) {
            throw new Error('Debes iniciar sesión para guardar el documento.');
        }

        const trimmedTitle = titulo.trim() || 'Documento de Evaluación';
        const docToSave: DocumentoPlantillaJSON = {
            ...documento,
            titulo_documento: trimmedTitle,
        };

        const savedFile = await TemplateService.saveTemplateDocument({
            archivoId: currentArchivoId,
            documentoJson: docToSave,
            ref_evaluacion: evalId,
            ref_gestor: profile.id,
            tipo_documento: tipoDoc,
            nombrePersonalizado: trimmedTitle,
            injectQr,
            qrPosition,
            evalUrl,
        });

        // Cancelar auto-backup pendiente para que no reescriba en LocalStorage
        if (draftDebounceRef.current) {
            clearTimeout(draftDebounceRef.current);
        }

        // Limpiar borradores locales de LocalStorage
        clearLocalDraft(evalId, currentArchivoId);
        clearLocalDraft(evalId, undefined);
        if (savedFile?.id) {
            clearLocalDraft(evalId, savedFile.id);
        }

        // Sincronizar documento en estado
        setDocumento(docToSave);

        // Actualizar snapshot de guardado -> isDirty pasa inmediatamente a false
        const newSnapshot = computeSnapshot(trimmedTitle, docToSave);
        setLastSavedSnapshot(newSnapshot);

        // Si era un archivo nuevo recién creado, actualizar ID y query param sin recargar
        if (savedFile?.id && savedFile.id !== currentArchivoId) {
            setCurrentArchivoId(savedFile.id);
            if (typeof window !== 'undefined') {
                const newUrl = new URL(window.location.href);
                newUrl.searchParams.set('archivoId', savedFile.id);
                window.history.replaceState({ smartevalEditor: true }, '', newUrl.toString());
            }
        }

        return savedFile;
    };

    // Guardado automático inicial para plantillas recién creadas (!archivoId)
    useEffect(() => {
        if (archivoId || initialSaveExecutedRef.current) return;
        initialSaveExecutedRef.current = true;

        const executeInitialSave = async () => {
            try {
                setIsInitialSaving(true);
                const saved = await performSave();
                if (saved?.id) {
                    feedback.success(
                        'Documento creado',
                        `"${saved.nombre?.replace(/\.pdf$/i, '') || titulo}" se ha guardado en la evaluación.`
                    );
                }
            } catch (err: any) {
                console.error('Error en autoguardado inicial de plantilla:', err);
                feedback.error(
                    'Error al inicializar documento',
                    err.message || 'No se pudo guardar automáticamente en la evaluación.'
                );
            } finally {
                setIsInitialSaving(false);
            }
        };

        executeInitialSave();
    }, [archivoId]);

    // Guardar / Compilar en SmartEval y permanecer en el editor
    const handleSaveDocument = async () => {
        try {
            setSaving(true);
            await performSave();

            feedback.success(
                currentArchivoId ? 'Plantilla actualizada' : 'Documento guardado con éxito',
                `"${titulo}" se ha compilado y guardado correctamente en la evaluación.`
            );
        } catch (error: any) {
            console.error('Error al guardar documento de plantilla:', error);
            feedback.error('Error al guardar plantilla', error.message || 'No se pudo generar el documento PDF.');
        } finally {
            setSaving(false);
        }
    };

    // Confirmar Guardar y Salir desde el Modal
    const handleConfirmSaveAndLeave = async () => {
        try {
            setSaving(true);
            const target = pendingNavigationUrl || `/docente/curso/${courseId}/evaluacion/${evalId}`;
            await performSave();
            isNavigatingAwayRef.current = true;
            setShowUnsavedModal(false);
            window.location.href = target;
        } catch (err: any) {
            console.error('Error al guardar y salir:', err);
            feedback.error('Error al guardar', err.message || 'No se pudo guardar la plantilla.');
        } finally {
            setSaving(false);
        }
    };

    // Confirmar Descartar y Salir desde el Modal
    const handleConfirmDiscardAndLeave = () => {
        const target = pendingNavigationUrl || `/docente/curso/${courseId}/evaluacion/${evalId}`;
        clearLocalDraft(evalId, currentArchivoId);
        isNavigatingAwayRef.current = true;
        setShowUnsavedModal(false);
        window.location.href = target;
    };

    // Cancelar salida y seguir editando
    const handleCancelLeave = () => {
        setShowUnsavedModal(false);
        setPendingNavigationUrl(null);
    };

    // Navegar atrás con verificación isDirty e isInitialSaving
    const handleNavigateBack = () => {
        const defaultBackUrl = `/docente/curso/${courseId}/evaluacion/${evalId}`;
        if (isInitialSaving) {
            feedback.info('Guardando documento', 'Espera un momento mientras se completa la creación del archivo...');
            return;
        }
        if (isDirty) {
            setPendingNavigationUrl(defaultBackUrl);
            setShowUnsavedModal(true);
        } else {
            isNavigatingAwayRef.current = true;
            window.location.href = defaultBackUrl;
        }
    };

    // Descargar borrador localmente
    const handleDownloadDraft = async () => {
        try {
            const blob = await TemplateService.compileToBlob({
                ...documento,
                titulo_documento: titulo,
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${titulo.replace(/[^a-zA-Z0-9.-]/g, '_')}.pdf`;
            a.click();
            URL.revokeObjectURL(url);
        } catch (err) {
            console.error('Error al descargar borrador:', err);
        }
    };

    return (
        <div className="flex flex-col h-full gap-3 overflow-hidden">
            {/* Barra Superior de Herramientas y Navegación */}
            <div className="bg-white border border-border rounded-2xl shadow-xs px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0 z-20">
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={handleNavigateBack}
                        className="p-2 rounded-xl border border-border text-neutral hover:bg-tertiary hover:text-heading transition-colors cursor-pointer"
                        title="Volver a los archivos"
                    >
                        <ArrowLeftIcon size={18} />
                    </button>
                    <div>
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                value={titulo}
                                onChange={(e) => setTitulo(e.target.value)}
                                placeholder="Título del Documento..."
                                className="text-lg sm:text-xl max-w-72 font-bold text-heading border-b border-transparent hover:border-border focus:border-primary focus:outline-none px-1 rounded transition-colors"
                            />
                        </div>
                        <p className="text-xs text-neutral px-1">
                            {courseName}
                        </p>
                    </div>
                </div>

                {/* Controles de vista y acciones */}
                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Selector de modo de vista */}
                    <div className="flex items-center bg-tertiary/60 p-1 rounded-xl border border-border/70 text-xs font-medium">
                        <button
                            type="button"
                            onClick={() => setViewMode('EDITOR')}
                            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${viewMode === 'EDITOR'
                                ? 'bg-white text-heading font-bold shadow-xs'
                                : 'text-neutral hover:text-heading'
                                }`}
                        >
                            Editor
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('SPLIT')}
                            className={`hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${viewMode === 'SPLIT'
                                ? 'bg-white text-heading font-bold shadow-xs'
                                : 'text-neutral hover:text-heading'
                                }`}
                        >
                            <SplitIcon size={14} />
                            <span>Dividido</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('PREVIEW')}
                            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${viewMode === 'PREVIEW'
                                ? 'bg-white text-heading font-bold shadow-xs'
                                : 'text-neutral hover:text-heading'
                                }`}
                        >
                            <EyeIcon size={14} />
                            <span>Vista Previa</span>
                        </button>
                    </div>

                    {/* Indicador de estado de guardado */}
                    {isInitialSaving ? (
                        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-lg">
                            <div className="w-2 h-2 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                            Guardando inicial...
                        </span>
                    ) : isDirty ? (
                        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-lg">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                            Cambios sin guardar
                        </span>
                    ) : (
                        <span className="hidden sm:inline-flex items-center gap-1 text-xs text-neutral/70 px-2 py-1">
                            <CheckIcon size={14} className="text-emerald-500" />
                            Guardado
                        </span>
                    )}

                    {/* Botón Descargar borrador */}
                    <button
                        type="button"
                        onClick={handleDownloadDraft}
                        disabled={isInitialSaving}
                        title="Descargar PDF en tu equipo"
                        className="btn btn-sm btn-secondary disabled:opacity-50"
                    >
                        <DownloadIcon size={15} />
                        <span className="hidden md:inline">Descargar PDF</span>
                    </button>

                    {/* Botón Guardar en SmartEval */}
                    <button
                        type="button"
                        onClick={handleSaveDocument}
                        disabled={saving || isInitialSaving}
                        className="btn btn-sm btn-primary disabled:opacity-50"
                    >
                        {saving || isInitialSaving ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                <span>{isInitialSaving ? 'Inicializando...' : 'Compilando...'}</span>
                            </>
                        ) : (
                            <>
                                <CheckIcon size={16} />
                                <span>Guardar</span>
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Banner de Recuperación de Borrador Local si existe */}
            {recoveredDraft && (
                <DraftRecoveryBanner
                    draftAge={formatDraftAge(recoveredDraft.timestamp)}
                    onRestore={handleRestoreDraft}
                    onDiscard={handleDiscardRecoveredDraft}
                />
            )}

            {/* Opciones de Configuración Rápida (Categoría académica y QR) */}
            {/* <div className="bg-white border border-border rounded-xl p-3 shadow-2xs flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-2">
                        <span className="font-bold text-heading">Categoría Académica:</span>
                        <select
                            value={tipoDoc}
                            onChange={(e) => setTipoDoc(e.target.value as TipoDocumentoAcademico)}
                            className="bg-white border border-border rounded-lg px-2.5 py-1 text-xs text-heading font-medium"
                        >
                            <option value="DOCUMENTO">Documento de Evaluación (Prueba / Control)</option>
                            <option value="INSTRUMENTO">Instrumento de Evaluación (Rúbrica / Pauta)</option>
                            <option value="APOYO">Material de Apoyo</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <span className="font-medium text-neutral">Formato Hoja:</span>
                        <span className="font-bold text-heading bg-tertiary px-2 py-0.5 rounded">A4</span>
                    </div>
                </div> */}

            {/* Opción de Inyección de QR */}
            {/* <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={injectQr}
                            onChange={(e) => setInjectQr(e.target.checked)}
                            className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                        />
                        <span className="font-bold text-heading">Inyectar Código QR al Repositorio</span>
                    </label>

                    {injectQr && (
                        <select
                            value={qrPosition}
                            onChange={(e) => setQrPosition(e.target.value as QrCornerPosition)}
                            className="bg-white border border-border rounded-lg px-2 py-1 text-xs text-heading"
                        >
                            <option value="TOP_RIGHT">Esquina Superior Derecha</option>
                            <option value="TOP_LEFT">Esquina Superior Izquierda</option>
                            <option value="BOTTOM_RIGHT">Esquina Inferior Derecha</option>
                            <option value="BOTTOM_LEFT">Esquina Inferior Izquierda</option>
                        </select>
                    )}
                </div>
            </div> */}

            {/* Cuerpo del Editor: Vista de Bloques o Split */}
            <div className={`flex-1 min-h-0 grid gap-4 ${viewMode === 'SPLIT' ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
                {/* Columna de Edición de Bloques */}
                {viewMode !== 'PREVIEW' && (
                    <div
                        className={`h-full overflow-y-auto space-y-4 pr-2 pb-16 custom-scrollbar ${viewMode === 'SPLIT' ? 'lg:col-span-6' : 'w-full max-w-4xl mx-auto'
                            }`}
                    >
                        {documento.bloques.map((bloque, index) => {
                            const commonProps = {
                                saltoPagina: !!bloque.salto_pagina_antes,
                                canMoveUp: index > 0,
                                canMoveDown: index < documento.bloques.length - 1,
                                onMoveUp: () => handleMoveBlock(index, 'UP'),
                                onMoveDown: () => handleMoveBlock(index, 'DOWN'),
                                onDuplicate: () => handleDuplicateBlock(index),
                                onDelete: () => handleDeleteBlock(index),
                                onTogglePageBreak: () => handleTogglePageBreak(index),
                            };

                            switch (bloque.tipo) {
                                case 'ENCABEZADO_INSTITUCIONAL':
                                    return (
                                        <EncabezadoBloque
                                            key={bloque.id}
                                            contenido={bloque.contenido}
                                            onChange={(updated) => handleUpdateBlock(index, updated)}
                                            {...commonProps}
                                        />
                                    );

                                case 'DATOS_ESTUDIANTE':
                                    return (
                                        <DatosEstudianteBloque
                                            key={bloque.id}
                                            contenido={bloque.contenido}
                                            onChange={(updated) => handleUpdateBlock(index, updated)}
                                            {...commonProps}
                                        />
                                    );

                                case 'METADATOS_ACTIVIDAD':
                                    return (
                                        <MetadatosActividadBloque
                                            key={bloque.id}
                                            contenido={bloque.contenido}
                                            onChange={(updated) => handleUpdateBlock(index, updated)}
                                            {...commonProps}
                                        />
                                    );

                                case 'INSTRUCCIONES_GENERALES':
                                    return (
                                        <InstruccionesBloque
                                            key={bloque.id}
                                            contenido={bloque.contenido}
                                            onChange={(updated) => handleUpdateBlock(index, updated)}
                                            {...commonProps}
                                        />
                                    );

                                case 'SECCION_TITULO':
                                    return (
                                        <SeccionTituloBloque
                                            key={bloque.id}
                                            contenido={bloque.contenido}
                                            onChange={(updated) => handleUpdateBlock(index, updated)}
                                            {...commonProps}
                                        />
                                    );

                                case 'ITEM_PREGUNTA':
                                    return (
                                        <ItemPreguntaBloque
                                            key={bloque.id}
                                            contenido={bloque.contenido}
                                            onChange={(updated) => handleUpdateBlock(index, updated)}
                                            {...commonProps}
                                        />
                                    );

                                case 'CODIGO_FUENTE':
                                    return (
                                        <CodigoFuenteBloque
                                            key={bloque.id}
                                            contenido={bloque.contenido}
                                            onChange={(updated) => handleUpdateBlock(index, updated)}
                                            {...commonProps}
                                        />
                                    );

                                case 'IMAGEN_FIGURA':
                                    return (
                                        <ImagenFiguraBloque
                                            key={bloque.id}
                                            contenido={bloque.contenido}
                                            onChange={(updated) => handleUpdateBlock(index, updated)}
                                            {...commonProps}
                                        />
                                    );

                                case 'MATRIZ_RUBRICA':
                                    return (
                                        <MatrizRubricaBloque
                                            key={bloque.id}
                                            contenido={bloque.contenido}
                                            onChange={(updated) => handleUpdateBlock(index, updated)}
                                            {...commonProps}
                                        />
                                    );

                                case 'TABLA_LISTA_COTEJO':
                                    return (
                                        <TablaListaCotejoBloque
                                            key={bloque.id}
                                            contenido={bloque.contenido}
                                            onChange={(updated) => handleUpdateBlock(index, updated)}
                                            {...commonProps}
                                        />
                                    );

                                case 'TEXTO_LIBRE':
                                    return (
                                        <TextoLibreBloque
                                            key={bloque.id}
                                            contenido={bloque.contenido}
                                            onChange={(updated) => handleUpdateBlock(index, updated)}
                                            {...commonProps}
                                        />
                                    );

                                default:
                                    return null;
                            }
                        })}

                        {/* Menú para agregar más bloques */}
                        <AddBlockMenu onAddBlock={handleAddBlock} />
                    </div>
                )}

                {/* Columna de Vista Previa PDF en Vivo */}
                {viewMode !== 'EDITOR' && (
                    <div
                        className={`h-full flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-md ${viewMode === 'SPLIT' ? 'lg:col-span-6' : 'w-full max-w-4xl mx-auto'
                            }`}
                    >
                        <React.Suspense fallback={<PdfViewerSkeleton />}>
                            <PdfCanvasViewer
                                blob={previewBlob}
                                loading={previewLoading}
                            />
                        </React.Suspense>
                    </div>
                )}
            </div>

            {/* Modal de Confirmación de Cambios sin Guardar */}
            <UnsavedChangesModal
                isOpen={showUnsavedModal}
                isSaving={saving}
                onSaveAndLeave={handleConfirmSaveAndLeave}
                onDiscardAndLeave={handleConfirmDiscardAndLeave}
                onCancel={handleCancelLeave}
            />
        </div>
    );
};
