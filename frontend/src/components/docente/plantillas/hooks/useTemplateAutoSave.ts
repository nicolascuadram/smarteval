import { useState, useEffect, useRef, useMemo } from 'react';
import type { DocumentoPlantillaJSON } from '../../../../types/template.types';
import type {
    TipoDocumentoAcademico,
    QrCornerPosition,
    EstadoVisibilidadArchivo,
} from '../../../../types/database.types';
import { TemplateService } from '../../../../services/TemplateService';
import { loadUserProfile } from '../../../../stores/authStore';
import { feedback } from '../../../../utils/feedback';
import {
    saveLocalDraft,
    getLocalDraft,
    clearLocalDraft,
    type TemplateDraftPayload,
} from '../../../../utils/templateDraftStorage';
import { computeSnapshot } from './useTemplateDocument';

interface UseTemplateAutoSaveProps {
    evalId: string;
    courseId: string;
    evalUrl: string;
    initialData: DocumentoPlantillaJSON;
    archivoId?: string;
    documento: DocumentoPlantillaJSON;
    setDocumento: (doc: DocumentoPlantillaJSON) => void;
    titulo: string;
    setTitulo: (t: string) => void;
    tipoDoc: TipoDocumentoAcademico;
    injectQr: boolean;
    qrPosition: QrCornerPosition;
    estadoVisibilidad: EstadoVisibilidadArchivo;
}

export const useTemplateAutoSave = ({
    evalId,
    courseId,
    evalUrl,
    initialData,
    archivoId,
    documento,
    setDocumento,
    titulo,
    setTitulo,
    tipoDoc,
    injectQr,
    qrPosition,
    estadoVisibilidad,
}: UseTemplateAutoSaveProps) => {
    const [currentArchivoId, setCurrentArchivoId] = useState<string | undefined>(archivoId);
    const [saving, setSaving] = useState(false);
    const [isInitialSaving, setIsInitialSaving] = useState(!archivoId);
    const initialSaveExecutedRef = useRef(false);

    // Snapshot reactivo de la última versión guardada en el servidor
    const [lastSavedSnapshot, setLastSavedSnapshot] = useState<string>(() =>
        computeSnapshot(initialData.titulo_documento || 'Documento de Evaluación', initialData)
    );
    const [lastSavedVisibilidad, setLastSavedVisibilidad] = useState<EstadoVisibilidadArchivo>(
        estadoVisibilidad
    );

    // Bandera para permitir la navegación programática sin interceptar
    const isNavigatingAwayRef = useRef<boolean>(false);

    // Detección en tiempo real de cambios no guardados
    const isDirty = useMemo(() => {
        const currentSnapshot = computeSnapshot(titulo, documento);
        return currentSnapshot !== lastSavedSnapshot || estadoVisibilidad !== lastSavedVisibilidad;
    }, [titulo, documento, lastSavedSnapshot, estadoVisibilidad, lastSavedVisibilidad]);

    // Modal de confirmación al salir
    const [showUnsavedModal, setShowUnsavedModal] = useState(false);
    const [pendingNavigationUrl, setPendingNavigationUrl] = useState<string | null>(null);

    // Borrador recuperable desde LocalStorage
    const [recoveredDraft, setRecoveredDraft] = useState<TemplateDraftPayload | null>(null);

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
    }, [isDirty, titulo, documento, evalId, currentArchivoId, isInitialSaving]);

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

    // Ejecutar guardado en Supabase (retorna el archivo guardado)
    const performSave = async (overrideVisibilidad?: EstadoVisibilidadArchivo) => {
        const profile = await loadUserProfile();
        if (!profile) {
            throw new Error('Debes iniciar sesión para guardar el documento.');
        }

        const trimmedTitle = titulo.trim() || 'Documento de Evaluación';
        const docToSave: DocumentoPlantillaJSON = {
            ...documento,
            titulo_documento: trimmedTitle,
        };
        const targetVisibilidad: EstadoVisibilidadArchivo = overrideVisibilidad ?? estadoVisibilidad;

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
            estado_visibilidad: targetVisibilidad,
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
        setLastSavedVisibilidad(savedFile?.estado_visibilidad || targetVisibilidad);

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
                const saved = await performSave('OCULTO');
                if (saved?.id) {
                    feedback.success(
                        'Documento inicializado (Oculto)',
                        `"${saved.nombre?.replace(/\.pdf$/i, '') || titulo}" se guardó en estado Oculto. Permanecerá privado mientras lo editas.`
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
            const saved = await performSave();
            const effectiveVis = saved?.estado_visibilidad || estadoVisibilidad;
            const visLabel =
                effectiveVis === 'OCULTO'
                    ? 'Oculto (privado)'
                    : effectiveVis === 'PROGRAMADO'
                    ? 'Programado'
                    : 'Visible para estudiantes';

            feedback.success(
                currentArchivoId ? 'Plantilla actualizada' : 'Documento guardado con éxito',
                `"${titulo}" se ha compilado y guardado como ${visLabel}.`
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

    return {
        currentArchivoId,
        saving,
        isInitialSaving,
        isDirty,
        showUnsavedModal,
        recoveredDraft,
        handleRestoreDraft,
        handleDiscardRecoveredDraft,
        handleSaveDocument,
        handleConfirmSaveAndLeave,
        handleConfirmDiscardAndLeave,
        handleCancelLeave,
        handleNavigateBack,
        performSave,
    };
};
