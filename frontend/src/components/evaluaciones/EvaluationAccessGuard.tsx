import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@core/hooks/useAuth';
import { usePagination } from '@core/hooks/usePagination';
import { ListPagination } from '@components/ui';
import { StudentAccessService } from '@services/StudentAccessService';
import { GestorService } from '@services/GestorService';
import { StudentService } from '@services/StudentService';
import { FileService } from '@services/FileService';
import { NotificationService } from '@services/NotificationService';
import type { Evaluacion, Archivo, TipoDocumentoAcademico } from '@core/types/database.types';
import { formatTipoDoc } from '@core/utils/formatters';
import {
    BookOpenIcon,
    ClockIcon,
    DownloadIcon,
    FileTextIcon,
    ArrowRightIcon,
    LockIcon,
    ShieldAlertIcon,
    InfoIcon,
    EyeIcon,
    EyeOffIcon,
} from '@components/icons/react/Icons';
import { NotificationPermissionPrompt } from '@components/notificaciones/NotificationPermissionPrompt';
import { FileViewerModal } from '@components/archivos/viewer';
import { HeroFileCard } from './HeroFileCard';

interface EvaluationAccessGuardProps {
    evaluacion: Evaluacion;
    isPublic: boolean;
    initialFiles?: Archivo[];
}

export const EvaluationAccessGuard: React.FC<EvaluationAccessGuardProps> = ({
    evaluacion,
    isPublic,
    initialFiles = [],
}) => {
    const { user, loading: authLoading } = useAuth();
    const [checkingAccess, setCheckingAccess] = useState(!isPublic);
    const [hasAccess, setHasAccess] = useState(isPublic);
    const [files, setFiles] = useState<Archivo[]>(initialFiles);
    const [loadingFiles, setLoadingFiles] = useState(false);
    const [accessRecorded, setAccessRecorded] = useState(false);
    const [selectedFileForViewer, setSelectedFileForViewer] = useState<Archivo | null>(null);
    const [isViewerOpen, setIsViewerOpen] = useState(false);
    const [materialFilter, setMaterialFilter] = useState<'ALL' | TipoDocumentoAcademico>('ALL');

    const handleOpenFileViewer = (file: Archivo) => {
        setSelectedFileForViewer(file);
        setIsViewerOpen(true);
    };

    const handleCloseViewer = () => {
        setIsViewerOpen(false);
        setSelectedFileForViewer(null);
    };

    // Registro del acceso para descubrimiento
    const recordUserAccess = async (userId: string | null) => {
        if (evaluacion.estado === 'OCULTO') return;
        if (accessRecorded) return;
        setAccessRecorded(true);

        const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const accessType = urlParams?.get('src') === 'qr' ? 'QR_SCAN' : 'DIRECT_LINK';

        try {
            await StudentService.recordAccess({
                evalId: evaluacion.id,
                userId,
                accessType,
            });
        } catch (e) {
            console.warn('[EvaluationAccessGuard] Error registrando acceso:', e);
        }
    };

    // Efecto para cursos públicos: registrar acceso
    useEffect(() => {
        if (isPublic && evaluacion.estado !== 'OCULTO') {
            if (!authLoading) {
                recordUserAccess(user ? user.id : null);
            }
        }
    }, [isPublic, authLoading, user?.id, evaluacion.estado]);

    // Efecto para cursos restringidos: verificar autorización
    useEffect(() => {
        if (isPublic) return;

        if (authLoading) {
            return;
        }

        if (!user) {
            setCheckingAccess(false);
            setHasAccess(false);
            return;
        }

        const verifyAccess = async () => {
            try {
                setCheckingAccess(true);
                let authorized = user.rol === 'ADMIN';
                if (!authorized) {
                    const perms = await GestorService.getUserCoursePermissions(
                        evaluacion.ref_curso,
                        user.id
                    );
                    authorized = perms.isGestor;
                }
                if (!authorized) {
                    const userEmail = user.correo || '';
                    authorized = await StudentAccessService.checkAccess(
                        evaluacion.ref_curso,
                        userEmail
                    );
                }

                setHasAccess(authorized);

                if (authorized) {
                    // Cargar archivos protegidos solo si la evaluación está VISIBLE
                    if (evaluacion.estado === 'VISIBLE') {
                        setLoadingFiles(true);
                        try {
                            const loadedFiles = await FileService.getFilesByEvaluation(evaluacion.id);
                            setFiles(loadedFiles);
                        } catch (fe) {
                            console.error('Error cargando archivos:', fe);
                        } finally {
                            setLoadingFiles(false);
                        }
                    }

                    // Registrar acceso
                    await recordUserAccess(user.id);
                }
            } catch (err) {
                console.error('[EvaluationAccessGuard] Error verificando acceso:', err);
                setHasAccess(false);
            } finally {
                setCheckingAccess(false);
            }
        };

        verifyAccess();
    }, [isPublic, authLoading, user?.id, evaluacion.id, evaluacion.ref_curso, evaluacion.estado]);

    // Revelar en segundo plano cualquier archivo PROGRAMADO cuya fecha ya venció
    useEffect(() => {
        const hasDueScheduled = files.some(
            (f) =>
                f.estado_visibilidad === 'PROGRAMADO' &&
                f.fecha_disponibilidad &&
                Date.now() >= new Date(f.fecha_disponibilidad).getTime()
        );
        if (hasDueScheduled) {
            NotificationService.triggerScheduledCheck();
        }
    }, [files]);

    const now = Date.now();
    const visibleFiles = files.filter((f) => {
        if (f.estado_visibilidad === 'OCULTO') return false;
        const vis = f.estado_visibilidad || (f.fecha_disponibilidad ? 'PROGRAMADO' : 'VISIBLE');
        return (
            vis === 'VISIBLE' ||
            (vis === 'PROGRAMADO' && (!f.fecha_disponibilidad || now >= new Date(f.fecha_disponibilidad).getTime()))
        );
    });

    const scheduledFiles = files.filter((f) => {
        if (f.estado_visibilidad === 'OCULTO') return false;
        const vis = f.estado_visibilidad || (f.fecha_disponibilidad ? 'PROGRAMADO' : 'VISIBLE');
        return vis === 'PROGRAMADO' && !!f.fecha_disponibilidad && now < new Date(f.fecha_disponibilidad).getTime();
    });

    const officialDoc =
        visibleFiles.find((f) => f.tipo_documento === 'DOCUMENTO' && f.es_destacado) ||
        visibleFiles.find((f) => f.tipo_documento === 'DOCUMENTO') ||
        null;

    const officialInst =
        visibleFiles.find((f) => f.tipo_documento === 'INSTRUMENTO' && f.es_destacado) ||
        visibleFiles.find((f) => f.tipo_documento === 'INSTRUMENTO') ||
        null;

    const secondaryFiles = useMemo(
        () => visibleFiles.filter((f) => f.id !== officialDoc?.id && f.id !== officialInst?.id),
        [visibleFiles, officialDoc?.id, officialInst?.id]
    );

    const filteredSecondaryFiles = useMemo(() => {
        if (materialFilter === 'ALL') return secondaryFiles;
        return secondaryFiles.filter((f) => f.tipo_documento === materialFilter);
    }, [secondaryFiles, materialFilter]);

    const secondaryPagination = usePagination(filteredSecondaryFiles, 5, [evaluacion.id, materialFilter]);

    // 1. Estado de carga / comprobación
    if (!isPublic && (authLoading || checkingAccess)) {
        return (
            <div className="bg-surface rounded-3xl border border-border p-8 sm:p-12 text-center shadow-xs flex flex-col items-center justify-center gap-4">
                <div className="w-10 h-10 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
                <div className="flex flex-col gap-1">
                    <h2 className="text-base font-bold text-heading">Comprobando permisos de acceso</h2>
                    <p className="text-xs text-neutral">
                        Verificando lista de autorización para esta asignatura...
                    </p>
                </div>
            </div>
        );
    }

    // 2. Estado: Curso restringido y usuario NO autenticado
    if (!isPublic && !user) {
        const redirectUrl = encodeURIComponent(
            `/e/${evaluacion.slug_url || evaluacion.id}`
        );

        return (
            <div className="bg-surface rounded-3xl border border-border p-6 sm:p-10 text-center shadow-xs flex flex-col items-center gap-5 max-w-xl mx-auto">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                    <LockIcon size={30} />
                </div>

                <div className="flex flex-col gap-2">
                    <span className="px-3 py-1 text-micro font-bold uppercase rounded-full bg-primary/10 text-primary border border-primary/20 self-center">
                        Acceso Restringido
                    </span>
                    <h1 className="text-xl sm:text-2xl font-bold text-heading">
                        Esta evaluación requiere inicio de sesión
                    </h1>
                    <p className="text-neutral text-xs sm:text-sm leading-relaxed">
                        El docente ha configurado este curso ({evaluacion.curso?.nombre || 'Curso'}) con acceso restringido para estudiantes autorizados. Inicia sesión con tu correo institucional para comprobar tus permisos.
                    </p>
                </div>

                <div className="p-3.5 bg-tertiary/70 border border-border rounded-xl flex items-center gap-2.5 text-xs text-neutral w-full text-left">
                    <InfoIcon size={16} className="text-primary shrink-0" />
                    <span>
                        Solo los estudiantes registrados por el docente en la lista del curso podrán ver el material.
                    </span>
                </div>

                <a
                    href={`/auth?redirect=${redirectUrl}`}
                    className="btn btn-primary min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-xs w-full sm:w-auto"
                >
                    <span>Iniciar Sesión Institucional</span>
                    <ArrowRightIcon size={16} />
                </a>
            </div>
        );
    }

    // 3. Estado: Curso restringido y usuario AUTENTICADO pero NO AUTORIZADO
    if (!isPublic && user && !hasAccess) {
        return (
            <div className="bg-surface rounded-3xl border border-error-border p-6 sm:p-10 text-center shadow-xs flex flex-col items-center gap-5 max-w-xl mx-auto">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-error-bg text-error flex items-center justify-center">
                    <ShieldAlertIcon size={30} />
                </div>

                <div className="flex flex-col gap-2">
                    <span className="px-3 py-1 text-micro font-bold uppercase rounded-full bg-error-bg text-error border border-error-border self-center">
                        Acceso No Autorizado
                    </span>
                    <h1 className="text-xl sm:text-2xl font-bold text-heading">
                        No estás en la lista de este curso
                    </h1>
                    <p className="text-neutral text-xs sm:text-sm leading-relaxed">
                        Tu cuenta (<strong className="text-heading font-mono">{user.correo}</strong>) no se encuentra registrada en la lista de estudiantes autorizados para la asignatura{' '}
                        <strong>{evaluacion.curso?.nombre || 'Curso'}</strong>{evaluacion.curso?.codigo ? ` (${evaluacion.curso.codigo})` : ''}.
                    </p>
                </div>

                <div className="p-4 bg-warning-bg border border-warning-border rounded-2xl text-left text-xs text-warning flex flex-col gap-1 w-full leading-relaxed">
                    <div className="flex items-center gap-2 font-bold text-warning">
                        <InfoIcon size={16} className="text-warning shrink-0" />
                        <span>¿Cómo obtener acceso?</span>
                    </div>
                    <p className="text-warning/90 pl-6">
                        Solicita al docente a cargo de la asignatura que agregue tu correo institucional a la lista de estudiantes del curso en SmartEval.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto mt-2">
                    <a
                        href="/estudiante/cursos"
                        className="btn btn-primary min-h-[44px] w-full sm:w-auto flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                        <span>Ir a Mis Cursos</span>
                    </a>
                    <a
                        href="/"
                        className="btn btn-secondary min-h-[44px] w-full sm:w-auto flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                        <span>Volver al Inicio</span>
                    </a>
                </div>
            </div>
        );
    }

    // 4. Estado: Evaluación en estado OCULTO (En preparación por el docente)
    if (evaluacion.estado === 'OCULTO') {
        return (
            <div className="bg-surface rounded-3xl border border-border p-6 sm:p-10 text-center shadow-xs flex flex-col items-center gap-5 max-w-xl mx-auto">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-tertiary text-neutral flex items-center justify-center">
                    <EyeOffIcon size={30} />
                </div>

                <div className="flex flex-col gap-2">
                    <span className="px-3 py-1 text-micro font-bold uppercase rounded-full bg-tertiary text-neutral border border-border self-center">
                        EVALUACIÓN EN PREPARACIÓN
                    </span>
                    <h1 className="text-xl sm:text-2xl font-bold text-heading">
                        Evaluación aún no disponible
                    </h1>
                    <p className="text-neutral text-xs sm:text-sm leading-relaxed">
                        La evaluación <strong>&ldquo;{evaluacion.titulo}&rdquo;</strong>
                        {evaluacion.curso?.nombre ? ` de la asignatura ${evaluacion.curso.nombre}` : ''} aún no se encuentra habilitada por el equipo docente. Podrás acceder a sus documentos una vez que sea publicada.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto mt-2">
                    <a
                        href="/estudiante/cursos"
                        className="btn btn-primary min-h-[44px] w-full sm:w-auto flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                        <span>Ir a Mis Cursos</span>
                    </a>
                    <a
                        href="/"
                        className="btn btn-secondary min-h-[44px] w-full sm:w-auto flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                        <span>Volver al Inicio</span>
                    </a>
                </div>
            </div>
        );
    }

    // 5. Estado: Acceso concedido y evaluación VISIBLE
    return (
        <div className="flex flex-col gap-6 sm:gap-8 w-full">
            {/* Soft Prompt de Permiso de Notificaciones Push Web */}
            <NotificationPermissionPrompt />

            {/* Cabecera del Repositorio de la Evaluación */}
            <div
                className="bg-surface rounded-3xl border border-border p-5 sm:p-7 shadow-xs flex flex-col gap-5 sm:gap-6"
                data-eval-id={evaluacion.id}
            >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 text-xs font-bold uppercase rounded-full bg-primary/10 text-primary border border-primary/20">
                            {evaluacion.tipo}
                        </span>
                        <span className="px-2.5 py-1 text-xs font-bold uppercase rounded-full bg-success-bg text-success border border-success-border">
                            Disponible
                        </span>
                    </div>

                    <span className="text-xs text-neutral font-medium">
                        Código: <strong className="text-heading font-mono">{evaluacion.slug_url ? evaluacion.slug_url.slice(0, 8) : evaluacion.id.slice(0, 8)}...</strong>
                    </span>
                </div>

                <div>
                    <h1 className="text-xl sm:text-3xl font-extrabold text-heading tracking-tight leading-tight">
                        {evaluacion.titulo}
                    </h1>
                    {evaluacion.curso && (
                        <p className="text-neutral text-xs sm:text-sm mt-2 flex items-center gap-2 font-medium">
                            <BookOpenIcon size={16} className="text-primary shrink-0" />
                            <span>
                                {evaluacion.curso.nombre}{evaluacion.curso.codigo ? ` (${evaluacion.curso.codigo})` : ''} — {evaluacion.curso.periodo}
                            </span>
                        </p>
                    )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border/60 text-xs text-neutral">
                    <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-tertiary flex items-center justify-center font-bold text-primary shrink-0">
                            {evaluacion.gestor?.nombre_completo?.charAt(0) || 'D'}
                        </div>
                        <span className="truncate">
                            Docente: <strong className="text-heading">{evaluacion.gestor?.nombre_completo || 'Docente a cargo'}</strong>
                        </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-placeholder">
                        <ClockIcon size={14} className="shrink-0" />
                        <span>Repositorio digital oficial</span>
                    </div>
                </div>
            </div>

            {/* Material de la Evaluación */}
            <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg sm:text-xl font-bold text-heading tracking-tight flex items-center gap-2">
                        <span>Material Académico</span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-secondary text-primary">
                            {visibleFiles.length} disponible{visibleFiles.length === 1 ? '' : 's'}
                        </span>
                    </h2>
                </div>

                {loadingFiles ? (
                    <div className="w-full py-12 flex flex-col items-center justify-center gap-2">
                        <div className="w-6 h-6 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
                        <span className="text-xs text-neutral">Cargando material académico...</span>
                    </div>
                ) : visibleFiles.length > 0 ? (
                    <div className="flex flex-col gap-6">
                        {/* Hero Cards de Documento e Instrumento Oficiales */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                            <HeroFileCard
                                file={officialDoc}
                                category="DOCUMENTO"
                                onOpen={handleOpenFileViewer}
                            />
                            <HeroFileCard
                                file={officialInst}
                                category="INSTRUMENTO"
                                onOpen={handleOpenFileViewer}
                            />
                        </div>

                        {/* Materiales Complementarios y de Apoyo */}
                        {secondaryFiles.length > 0 && (
                            <div className="flex flex-col gap-3 pt-2">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                    <h3 className="text-sm font-bold text-heading">
                                        Materiales Complementarios y de Apoyo ({secondaryFiles.length})
                                    </h3>

                                    <div
                                        className="flex flex-wrap items-center gap-1.5"
                                        role="group"
                                        aria-label="Filtrar materiales complementarios por tipo"
                                    >
                                        {(
                                            [
                                                { value: 'ALL', label: 'Todos' },
                                                { value: 'DOCUMENTO', label: formatTipoDoc('DOCUMENTO') },
                                                { value: 'INSTRUMENTO', label: formatTipoDoc('INSTRUMENTO') },
                                                { value: 'APOYO', label: formatTipoDoc('APOYO') },
                                            ] as const
                                        ).map((opt) => {
                                            const active = materialFilter === opt.value;
                                            return (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() => setMaterialFilter(opt.value)}
                                                    aria-pressed={active}
                                                    className={`px-3 py-1.5 min-h-[36px] sm:min-h-[34px] rounded-xl text-xs font-semibold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
                                                        active
                                                            ? 'bg-primary text-white border-primary shadow-2xs'
                                                            : 'bg-surface text-neutral border-border hover:bg-tertiary hover:text-heading'
                                                    }`}
                                                >
                                                    {opt.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {filteredSecondaryFiles.length === 0 ? (
                                    <div className="bg-surface border border-border rounded-2xl p-6 text-center flex flex-col items-center justify-center gap-3 shadow-2xs">
                                        <p className="text-xs sm:text-sm text-neutral">
                                            No hay materiales complementarios de tipo{' '}
                                            <strong className="text-heading">
                                                {formatTipoDoc(materialFilter)}
                                            </strong>{' '}
                                            en esta evaluación.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setMaterialFilter('ALL')}
                                            className="btn btn-secondary btn-sm text-xs font-semibold rounded-xl"
                                        >
                                            Limpiar filtro
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <div className="grid grid-cols-1 gap-3">
                                            {secondaryPagination.paginatedItems.map((file) => {
                                                const isExternalVideo =
                                                    file.tipo_mime.includes('youtube') || file.tipo_mime.includes('vimeo');
                                                return (
                                                    <div
                                                        key={file.id}
                                                        className="bg-surface rounded-2xl border border-border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 shadow-xs hover:border-primary/40 transition-colors"
                                                    >
                                                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                                                            <div className="p-2.5 bg-secondary/50 text-primary rounded-xl shrink-0 mt-0.5 sm:mt-0">
                                                                <FileTextIcon size={20} />
                                                            </div>
                                                            <div className="min-w-0 flex flex-col">
                                                                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                                                                    <h4 className="text-sm sm:text-base font-bold text-heading truncate">
                                                                        {file.nombre}
                                                                    </h4>
                                                                    {file.qr_inyectado && (
                                                                        <span className="px-1.5 py-0.5 text-badge font-extrabold uppercase bg-primary/10 text-primary rounded shrink-0">
                                                                            QR
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <span className="text-xs text-neutral mt-0.5">
                                                                    {formatTipoDoc(file.tipo_documento, true)}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleOpenFileViewer(file)}
                                                                className="btn btn-secondary min-h-[44px] flex-1 sm:flex-initial sm:min-h-[38px] px-4 py-2 flex items-center justify-center gap-1.5 cursor-pointer text-xs font-semibold rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                                                                aria-label={`Ver archivo ${file.nombre} en la aplicación`}
                                                            >
                                                                <EyeIcon size={15} />
                                                                <span>Ver</span>
                                                            </button>

                                                            {!isExternalVideo && (
                                                                <a
                                                                    href={`/api/archivos/${file.id}?download=1`}
                                                                    download={file.nombre}
                                                                    className="btn btn-primary min-h-[44px] flex-1 sm:flex-initial sm:min-h-[38px] px-4 py-2 flex items-center justify-center gap-1.5 cursor-pointer text-xs font-semibold rounded-xl shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                                                                    title={`Descargar ${file.nombre}`}
                                                                    aria-label={`Descargar archivo ${file.nombre}`}
                                                                >
                                                                    <DownloadIcon size={15} />
                                                                    <span>Descargar</span>
                                                                </a>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        <ListPagination
                                            currentPage={secondaryPagination.currentPage}
                                            totalPages={secondaryPagination.totalPages}
                                            startIndex={secondaryPagination.startIndex}
                                            endIndex={secondaryPagination.endIndex}
                                            totalItems={secondaryPagination.totalItems}
                                            hasPrevPage={secondaryPagination.hasPrevPage}
                                            hasNextPage={secondaryPagination.hasNextPage}
                                            onPrevPage={secondaryPagination.prevPage}
                                            onNextPage={secondaryPagination.nextPage}
                                            label="materiales complementarios"
                                        />
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="bg-surface rounded-2xl border border-border p-8 text-center text-neutral flex flex-col items-center gap-2">
                        <FileTextIcon size={32} className="text-placeholder" />
                        <p className="font-bold text-heading text-sm">No hay material liberado aún</p>
                        <p className="text-xs text-placeholder max-w-sm">
                            El docente aún no ha publicado archivos visibles para esta evaluación.
                        </p>
                    </div>
                )}

                {/* Archivos Programados (si los hay) */}
                {scheduledFiles.length > 0 && (
                    <div className="mt-2 p-3.5 sm:p-4 rounded-2xl bg-warning-bg border border-warning-border flex items-center gap-3 text-xs text-warning">
                        <ClockIcon size={18} className="text-warning shrink-0" />
                        <span>
                            Hay <strong>{scheduledFiles.length} documento(s)</strong> programado(s) que se liberarán automáticamente al finalizar el periodo de evaluación.
                        </span>
                    </div>
                )}
            </div>

            {/* Modal de Previsualización In-App */}
            <FileViewerModal
                file={selectedFileForViewer}
                isOpen={isViewerOpen}
                onClose={handleCloseViewer}
                evaluationTitle={evaluacion.titulo}
            />
        </div>
    );
};
