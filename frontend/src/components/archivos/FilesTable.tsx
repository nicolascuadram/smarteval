import React, { useEffect, useState } from 'react';
import { useAuth } from '@core/hooks/useAuth';
import { usePagination } from '@core/hooks/usePagination';
import { supabase } from '@core/utils/supabase';
import { UploadFileModal } from './UploadFileModal';
import { FileSettingsModal } from './FileSettingsModal';
import { EvaluationVisibilityPromptModal } from './EvaluationVisibilityPromptModal';
import { FileViewerModal } from './viewer';
import { FileTextIcon, AlertCircleIcon } from '@components/icons/react/Icons';
import {
    Table,
    TableHeader,
    TableHead,
    TableBody,
    TableRow,
    TableLoadingRow,
    TableEmptyState,
    TableFooter,
    ConfirmDialog,
} from '@components/ui';
import { useFilesTable } from './useFilesTable';
import { FilesTableHeader } from './FilesTableHeader';
import { FileRowItem } from './FileRowItem';

interface FilesTableProps {
    evalId: string;
    courseId: string;
}

export const FilesTable: React.FC<FilesTableProps> = ({ evalId, courseId }) => {
    const { user } = useAuth();
    const [isAyudanteGestor, setIsAyudanteGestor] = useState(false);

    useEffect(() => {
        let active = true;
        if (user?.rol === 'ESTUDIANTE' && user.id && courseId) {
            Promise.resolve(
                supabase
                    .from('tabla_gestor_curso')
                    .select('id')
                    .eq('ref_curso', courseId)
                    .eq('ref_usuario', user.id)
                    .maybeSingle()
            )
                .then(({ data, error }) => {
                    if (active) {
                        setIsAyudanteGestor(!error && Boolean(data));
                    }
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
    }, [user?.id, user?.rol, courseId]);

    const canManage = user?.rol === 'DOCENTE' || user?.rol === 'ADMIN' || isAyudanteGestor;
    const {
        files,
        evaluation,
        setEvaluation,
        loading,
        search,
        setSearch,
        tipoFilter,
        setTipoFilter,
        estadoFilter,
        setEstadoFilter,
        showFilterMenu,
        setShowFilterMenu,
        filteredFiles,
        isUploadOpen,
        setIsUploadOpen,
        settingsFile,
        setSettingsFile,
        deletingFile,
        setDeletingFile,
        deleteLoading,
        downloadingId,
        togglingId,
        togglingFeaturedId,
        pendingPublishFile,
        setPendingPublishFile,
        publishingBoth,
        togglingEvalVisibility,
        viewerFile,
        isViewerOpen,
        handleCloseViewer,
        handleToggleEvaluationVisibility,
        handleToggleVisibility,
        handleToggleFeatured,
        handleConfirmPublishBoth,
        handleOpenFile,
        handleDownload,
        handleDelete,
        handleUploaded,
        handleUpdated,
        formatDisponibilidad,
        getFileEstado,
        formatTipoDoc,
        formatOrigen,
        renderFileIcon,
    } = useFilesTable(evalId);

    const pagination = usePagination(filteredFiles, 10, [search, tipoFilter, estadoFilter]);
    const hasVisibleFilesOnHiddenEval =
        evaluation?.estado === 'OCULTO' && files.some((f) => f.estado_visibilidad === 'VISIBLE');

    return (
        <div className="flex flex-col gap-6">
            <FilesTableHeader
                evaluation={evaluation}
                togglingEvalVisibility={togglingEvalVisibility}
                onToggleEvaluationVisibility={handleToggleEvaluationVisibility}
                onUploadClick={() => setIsUploadOpen(true)}
                search={search}
                onSearchChange={setSearch}
                showFilterMenu={showFilterMenu}
                onToggleFilterMenu={() => setShowFilterMenu(!showFilterMenu)}
                tipoFilter={tipoFilter}
                onSelectTipoFilter={(t) => {
                    setTipoFilter(t);
                    setShowFilterMenu(false);
                }}
                estadoFilter={estadoFilter}
                onSelectEstadoFilter={(st) => {
                    setEstadoFilter(st);
                    setShowFilterMenu(false);
                }}
                formatTipoDoc={formatTipoDoc}
            />

            {hasVisibleFilesOnHiddenEval && (
                <div
                    role="status"
                    className="bg-warning-bg border border-warning-border rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                    <div className="flex items-start sm:items-center gap-2.5 text-xs text-warning">
                        <AlertCircleIcon size={16} className="shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                        <span>
                            Hay archivos marcados como <strong>Visibles</strong> que permanecen retenidos para los estudiantes mientras la evaluación siga <strong>Oculta</strong>.
                        </span>
                    </div>
                    {canManage && (
                        <button
                            type="button"
                            disabled={togglingEvalVisibility}
                            onClick={() => handleToggleEvaluationVisibility()}
                            className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-surface text-warning border border-warning-border hover:bg-warning/10 transition-colors cursor-pointer shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary"
                        >
                            {togglingEvalVisibility ? 'Publicando...' : 'Publicar evaluación'}
                        </button>
                    )}
                </div>
            )}

            {/* Tabla de Archivos */}
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-[46%] min-w-[200px] px-4 py-3.5">Nombre</TableHead>
                        <TableHead className="w-[16%] min-w-[100px] px-4 py-3.5">Creador</TableHead>
                        <TableHead className="w-[16%] min-w-[100px] px-4 py-3.5">Disponibilidad</TableHead>
                        <TableHead className="w-[12%] min-w-[80px] px-4 py-3.5">Estado</TableHead>
                        <TableHead align="right" className="w-[10%] min-w-[80px] text-right px-4 py-3.5">Acciones</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading ? (
                        <TableLoadingRow colSpan={5} text="Cargando material académico..." />
                    ) : pagination.paginatedItems.length > 0 ? (
                        pagination.paginatedItems.map((file) => (
                            <FileRowItem
                                key={file.id}
                                file={file}
                                courseId={courseId}
                                evalId={evalId}
                                estado={getFileEstado(file)}
                                evaluationEstado={evaluation?.estado}
                                isToggling={togglingId === file.id}
                                isDownloading={downloadingId === file.id}
                                isTogglingFeatured={togglingFeaturedId === file.id}
                                onOpenFile={handleOpenFile}
                                onToggleVisibility={handleToggleVisibility}
                                onToggleFeatured={handleToggleFeatured}
                                onDownload={handleDownload}
                                onDeleteClick={setDeletingFile}
                                onSettingsClick={setSettingsFile}
                                formatTipoDoc={formatTipoDoc}
                                formatOrigen={formatOrigen}
                                formatDisponibilidad={formatDisponibilidad}
                                renderFileIcon={renderFileIcon}
                            />
                        ))
                    ) : (
                        <TableEmptyState
                            colSpan={5}
                            icon={<FileTextIcon size={32} className="text-placeholder mb-2" />}
                            title="No hay archivos en esta evaluación"
                            description={
                                search || tipoFilter !== 'ALL' || estadoFilter !== 'ALL' ? (
                                    'No coinciden archivos con los filtros actuales.'
                                ) : canManage ? (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => setIsUploadOpen(true)}
                                            className="text-primary font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1 rounded cursor-pointer"
                                        >
                                            Sube tu primer archivo o enlace multimedia
                                        </button>{' '}
                                        haciendo clic en "+ Nuevo Archivo".
                                    </>
                                ) : (
                                    'Sube tu primer archivo o enlace multimedia haciendo clic en "+ Nuevo Archivo".'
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
                    label="archivos"
                />
            </Table>

            {/* Modales */}
            <UploadFileModal
                evalId={evalId}
                userId={user?.id || ''}
                isOpen={isUploadOpen}
                onClose={() => setIsUploadOpen(false)}
                onUploaded={handleUploaded}
                evaluationEstado={evaluation?.estado || 'OCULTO'}
                onEvaluationPublished={(updatedEval) => setEvaluation(updatedEval)}
            />

            <FileSettingsModal
                file={settingsFile}
                isOpen={!!settingsFile}
                onClose={() => setSettingsFile(null)}
                onUpdated={handleUpdated}
                evaluationEstado={evaluation?.estado || 'OCULTO'}
                onEvaluationPublished={(updatedEval) => setEvaluation(updatedEval)}
                onDownload={(f) => handleDownload(f, {} as any)}
                onDeleteClick={setDeletingFile}
                onToggleFeatured={async (f) => {
                    await handleToggleFeatured(f);
                    setSettingsFile((prev) => (prev && prev.id === f.id ? { ...prev, es_destacado: !prev.es_destacado } : prev));
                }}
                isDownloading={downloadingId === settingsFile?.id}
                isTogglingFeatured={togglingFeaturedId === settingsFile?.id}
            />

            <EvaluationVisibilityPromptModal
                isOpen={!!pendingPublishFile}
                evalTitle={evaluation?.titulo}
                fileName={pendingPublishFile?.nombre}
                isLoading={publishingBoth}
                onConfirmPublishBoth={handleConfirmPublishBoth}
                onCancel={() => setPendingPublishFile(null)}
            />

            {/* Modal de confirmación de borrado */}
            <ConfirmDialog
                isOpen={!!deletingFile}
                title="¿Eliminar archivo?"
                message={
                    deletingFile
                        ? `¿Estás seguro de que deseas eliminar "${deletingFile.nombre}"? Esta acción no se puede deshacer y se borrará del almacenamiento.`
                        : ''
                }
                confirmText="Sí, eliminar"
                cancelText="Cancelar"
                isDanger
                isLoading={deleteLoading}
                onConfirm={handleDelete}
                onCancel={() => setDeletingFile(null)}
            />

            {/* Modal de Previsualización In-App para Docente */}
            <FileViewerModal
                file={viewerFile}
                isOpen={isViewerOpen}
                onClose={handleCloseViewer}
                apiEndpoint="/api/docente/archivos"
                evaluationTitle={evaluation?.titulo}
            />
        </div>
    );
};
