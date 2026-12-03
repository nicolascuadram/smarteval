import React, { useState, useEffect } from 'react';
import { EvaluationService } from '@services/EvaluationService';
import { GestorService } from '@services/GestorService';
import { useAuth } from '@core/hooks/useAuth';
import { usePagination } from '@core/hooks/usePagination';
import { feedback } from '@core/utils/feedback';
import { formatTipoEvaluacion } from '@core/utils/formatters';
import type { Evaluacion, EstadoEvaluacion } from '@core/types/database.types';
import { CreateEvalModal } from './CreateEvalModal';
import { EditEvalModal } from './EditEvalModal';
import { EvaluationQrModal } from './EvaluationQrModal';
import {
    ListFilterIcon,
    PlusIcon,
    Link2Icon,
    FileTextIcon,
    FolderIcon,
    SettingsIcon,
    EyeIcon,
    EyeOffIcon,
    ScanQrCodeIcon,
} from '@components/icons/react/Icons';
import {
    Table,
    TableHeader,
    TableHead,
    TableBody,
    TableRow,
    TableCell,
    TableLoadingRow,
    TableEmptyState,
    TableFooter,
    SearchInput,
} from '@components/ui';
import { navigate } from 'astro:transitions/client';

interface EvaluationsTableProps {
    courseId: string;
}

export const EvaluationsTable: React.FC<EvaluationsTableProps> = ({ courseId }) => {
    const { user } = useAuth();
    const [isAyudanteGestor, setIsAyudanteGestor] = useState(false);
    const canManage = user?.rol === 'DOCENTE' || user?.rol === 'ADMIN' || isAyudanteGestor;

    useEffect(() => {
        let active = true;
        if (user?.id && user.rol === 'ESTUDIANTE' && courseId) {
            GestorService.getUserCoursePermissions(courseId, user.id)
                .then((perms) => {
                    if (active) setIsAyudanteGestor(perms.isGestor);
                })
                .catch(() => {
                    if (active) setIsAyudanteGestor(false);
                });
        } else {
            setIsAyudanteGestor(false);
        }
        return () => {
            active = false;
        };
    }, [courseId, user?.id, user?.rol]);
    const [evaluations, setEvaluations] = useState<Evaluacion[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [tipoFilter, setTipoFilter] = useState<string>('ALL');
    const [estadoFilter, setEstadoFilter] = useState<string>('ALL');
    const [showFilterMenu, setShowFilterMenu] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [togglingId, setTogglingId] = useState<string | null>(null);

    // Modales
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [editingEval, setEditingEval] = useState<Evaluacion | null>(null);
    const [qrEval, setQrEval] = useState<Evaluacion | null>(null);

    const loadData = async () => {
        try {
            setLoading(true);
            const list = await EvaluationService.getEvaluationsByCourse(courseId);
            setEvaluations(list);
        } catch (error) {
            console.error('Error cargando evaluaciones:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [courseId]);

    // Copiar enlace único
    const handleCopyLink = (e: React.MouseEvent, slug: string, id: string) => {
        e.stopPropagation();
        const url = `${window.location.origin}/e/${slug}`;
        navigator.clipboard.writeText(url);
        setCopiedId(id);
        feedback.success('¡Enlace copiado!', 'La URL del repositorio se copió al portapapeles.');
        setTimeout(() => setCopiedId(null), 2000);
    };

    // Alternar rápidamente la visibilidad de la evaluación
    const handleToggleEstado = async (ev: Evaluacion, e: React.MouseEvent) => {
        e.stopPropagation();
        const nextEstado: EstadoEvaluacion = ev.estado === 'VISIBLE' ? 'OCULTO' : 'VISIBLE';

        try {
            setTogglingId(ev.id);
            const updated = await EvaluationService.setEvaluationVisibility(
                ev.id,
                nextEstado,
                'DOCENTE_MANUAL'
            );
            setEvaluations((prev) => prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
            if (nextEstado === 'VISIBLE') {
                feedback.success('Evaluación publicada', `"${ev.titulo}" ahora es visible para los estudiantes.`);
            } else {
                feedback.success(
                    'Evaluación ocultada',
                    `"${ev.titulo}" y sus archivos ahora están ocultos para los estudiantes.`
                );
            }
        } catch (err: any) {
            feedback.error('Error al cambiar visibilidad', err.message || 'No se pudo actualizar el estado de la evaluación.');
        } finally {
            setTogglingId(null);
        }
    };

    // Renderizado de badge interactivo de estado (Visible / Oculto)
    const renderEstadoBadge = (ev: Evaluacion) => {
        const isVisible = ev.estado === 'VISIBLE';
        if (isVisible) {
            return (
                <button
                    type="button"
                    disabled={togglingId === ev.id}
                    onClick={(e) => handleToggleEstado(ev, e)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-micro font-bold bg-success-bg text-success border border-success-border shadow-2xs hover:bg-success/10 transition-colors cursor-pointer disabled:opacity-50"
                    title="Visible para estudiantes. Haz clic para ocultar."
                >
                    <EyeIcon size={13} className="shrink-0" />
                    <span>Visible</span>
                </button>
            );
        }

        return (
            <button
                type="button"
                disabled={togglingId === ev.id}
                onClick={(e) => handleToggleEstado(ev, e)}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-micro font-bold bg-tertiary text-neutral border border-border shadow-2xs hover:bg-border/60 transition-colors cursor-pointer disabled:opacity-50"
                title="Oculto para estudiantes. Haz clic para hacer visible."
            >
                <EyeOffIcon size={13} className="shrink-0" />
                <span>Oculto</span>
            </button>
        );
    };

    // Filtrar evaluaciones
    const filteredEvaluations = evaluations.filter((ev) => {
        const matchesSearch = ev.titulo.toLowerCase().includes(search.toLowerCase());
        const matchesTipo = tipoFilter === 'ALL' || ev.tipo === tipoFilter;
        const matchesEstado = estadoFilter === 'ALL' || ev.estado === estadoFilter;
        return matchesSearch && matchesTipo && matchesEstado;
    });

    const pagination = usePagination(filteredEvaluations, 10, [search, tipoFilter, estadoFilter]);

    const handleCreated = (newEval: Evaluacion) => {
        setEvaluations((prev) => [newEval, ...prev]);
    };

    const handleUpdated = (updated: Evaluacion) => {
        setEvaluations((prev) => prev.map((ev) => (ev.id === updated.id ? updated : ev)));
    };

    const handleDeleted = (deletedId: string) => {
        setEvaluations((prev) => prev.filter((ev) => ev.id !== deletedId));
    };

    const filterLabels: Record<string, string> = {
        ALL: 'Todos los estados',
        VISIBLE: 'Visible',
        OCULTO: 'Oculto',
    };

    return (
        <div className="flex flex-col gap-6">
            {/* Header de la sección */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">Evaluaciones</h1>
                    <p className="text-sm text-neutral mt-1">Gestiona las evaluaciones de tu curso.</p>
                </div>

                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="btn btn-primary flex items-center justify-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-xl shadow-xs"
                >
                    <PlusIcon size={18} />
                    <span>Crear Evaluación</span>
                </button>
            </div>

            {/* Barra de Búsqueda y Filtro */}
            <div className="flex justify-between items-center gap-3">
                <SearchInput
                    value={search}
                    onChange={setSearch}
                    placeholder="Buscar evaluaciones..."
                    maxWidth="max-w-md"
                />

                <div className="relative">
                    <button
                        onClick={() => setShowFilterMenu(!showFilterMenu)}
                        className={`btn-filter ${tipoFilter !== 'ALL' || estadoFilter !== 'ALL' ? 'text-primary' : 'text-heading'
                            }`}
                    >
                        <ListFilterIcon size={16} />
                        <span>Filtrar</span>
                    </button>

                    {showFilterMenu && (
                        <div className="absolute right-0 mt-2 w-56 bg-surface border border-border rounded-xl shadow-lg p-3 z-30 animate-in fade-in duration-100 flex flex-col gap-2">
                            <div>
                                <p className="text-micro font-bold uppercase tracking-wider text-placeholder px-2 mb-1">
                                    Estado
                                </p>
                                <div className="flex flex-col gap-0.5">
                                    {['ALL', 'VISIBLE', 'OCULTO'].map((st) => (
                                        <button
                                            key={st}
                                            onClick={() => {
                                                setEstadoFilter(st);
                                                setShowFilterMenu(false);
                                            }}
                                            className={`w-full text-left px-2 py-1 text-xs rounded-lg font-medium cursor-pointer ${estadoFilter === st ? 'bg-primary/10 text-primary font-bold' : 'text-neutral hover:bg-tertiary'
                                                }`}
                                        >
                                            {filterLabels[st] || st}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Tabla de Evaluaciones */}
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Título de la Evaluación</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead>Creador</TableHead>
                        <TableHead>URL</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading ? (
                        <TableLoadingRow colSpan={6} message="Cargando evaluaciones..." />
                    ) : pagination.paginatedItems.length > 0 ? (
                        pagination.paginatedItems.map((ev) => {
                            const creatorName = ev.gestor?.nombre_completo || 'Docente';
                            const isCopied = copiedId === ev.id;
                            const isVisible = ev.estado === 'VISIBLE';

                            return (
                                <TableRow
                                    key={ev.id}
                                    onClick={() => navigate(`/docente/curso/${courseId}/evaluacion/${ev.id}`)}
                                    className="cursor-pointer"
                                >
                                    {/* Título con Icono */}
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-secondary/50 text-primary rounded-xl shrink-0">
                                                <FileTextIcon size={18} />
                                            </div>
                                            <span className="font-bold text-heading group-hover:text-primary transition-colors">
                                                {ev.titulo}
                                            </span>
                                        </div>
                                    </TableCell>

                                    {/* Tipo */}
                                    <TableCell className="text-neutral font-medium">
                                        {formatTipoEvaluacion(ev.tipo)}
                                    </TableCell>

                                    {/* Creador */}
                                    <TableCell className="text-neutral font-medium">
                                        {creatorName}
                                    </TableCell>

                                    {/* Botones Enlace y QR */}
                                    <TableCell onClick={(e) => e.stopPropagation()}>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={(e) => handleCopyLink(e, ev.slug_url, ev.id)}
                                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${isCopied
                                                    ? 'bg-success-bg text-success font-bold border-success/20'
                                                    : 'text-primary hover:bg-primary/10 border-primary/20'
                                                    }`}
                                                title="Copiar enlace directo"
                                            >
                                                <Link2Icon size={14} />
                                                <span>{isCopied ? '¡Copiado!' : 'Enlace'}</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setQrEval(ev);
                                                }}
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer border border-primary/20"
                                                title="Ver, descargar o proyectar código QR"
                                            >
                                                <ScanQrCodeIcon size={14} />
                                                <span>QR</span>
                                            </button>
                                        </div>
                                    </TableCell>

                                    {/* Estado */}
                                    <TableCell onClick={(e) => e.stopPropagation()}>
                                        {renderEstadoBadge(ev)}
                                    </TableCell>

                                    {/* Acciones */}
                                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                        <div className="flex items-center justify-end gap-2">
                                            {/* Botón Rápido Alternar Visibilidad */}
                                            {/*<button
                                                type="button"
                                                onClick={(e) => handleToggleEstado(ev, e)}
                                                disabled={togglingId === ev.id}
                                                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shadow-2xs cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary ${isVisible
                                                        ? 'bg-success hover:bg-success/90 text-white'
                                                        : 'bg-tertiary hover:bg-border/80 text-body border border-border'
                                                    }`}
                                                title={
                                                    isVisible
                                                        ? 'Ocultar evaluación a estudiantes'
                                                        : 'Hacer evaluación visible para estudiantes'
                                                }
                                                aria-label={
                                                    isVisible
                                                        ? `Ocultar evaluación ${ev.titulo} a estudiantes`
                                                        : `Hacer evaluación ${ev.titulo} visible para estudiantes`
                                                }
                                            >
                                                {isVisible ? <EyeIcon size={16} /> : <EyeOffIcon size={16} />}
                                            </button>*/}

                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setEditingEval(ev);
                                                }}
                                                className="w-8 h-8 rounded-lg bg-neutral hover:bg-neutral/80 text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                                                title="Configurar evaluación"
                                                aria-label={`Configurar evaluación ${ev.titulo}`}
                                            >
                                                <SettingsIcon size={16} />
                                            </button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        })
                    ) : (
                        <TableEmptyState
                            colSpan={6}
                            icon={<FolderIcon size={32} className="text-placeholder mb-2" />}
                            title="No hay evaluaciones disponibles"
                            description={
                                search || tipoFilter !== 'ALL' || estadoFilter !== 'ALL' ? (
                                    'No coinciden evaluaciones con los filtros actuales.'
                                ) : canManage ? (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => setIsCreateOpen(true)}
                                            className="text-primary font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1 rounded cursor-pointer"
                                        >
                                            Crea tu primera evaluación
                                        </button>{' '}
                                        haciendo clic en "+ Crear Evaluación".
                                    </>
                                ) : (
                                    'Crea tu primera evaluación haciendo clic en "+ Crear Evaluación".'
                                )
                            }
                        />
                    )}
                </TableBody>
                <TableFooter
                    currentPage={pagination.currentPage}
                    totalPages={pagination.totalPages}
                    startIndex={pagination.startIndex}
                    endIndex={pagination.endIndex}
                    totalItems={pagination.totalItems}
                    hasPrevPage={pagination.hasPrevPage}
                    hasNextPage={pagination.hasNextPage}
                    onPrevPage={pagination.prevPage}
                    onNextPage={pagination.nextPage}
                    label="evaluaciones"
                />
            </Table>

            {/* Modales */}
            <CreateEvalModal
                courseId={courseId}
                userId={user?.id || ''}
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onCreated={handleCreated}
            />

            <EditEvalModal
                evaluation={editingEval}
                isOpen={!!editingEval}
                onClose={() => setEditingEval(null)}
                onUpdated={handleUpdated}
                onDeleted={handleDeleted}
            />

            <EvaluationQrModal
                evaluation={qrEval}
                isOpen={!!qrEval}
                onClose={() => setQrEval(null)}
            />
        </div>
    );
};
