import React from 'react';
import { useAuth } from '@core/hooks/useAuth';
import { UploadFileModal } from './UploadFileModal';
import { FileSettingsModal } from './FileSettingsModal';
import { EvaluationVisibilityPromptModal } from './EvaluationVisibilityPromptModal';
import { FileViewerModal } from './viewer';
import { FileTextIcon, ChevronLeftIcon, ChevronRightIcon } from '@components/icons/react/Icons';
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
    const canManage = user?.rol === 'DOCENTE' || user?.rol === 'ADMIN';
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
                    ) : filteredFiles.length > 0 ? (
                        filteredFiles.map((file) => (
                            <FileRowItem
                                key={file.id}
                                file={file}
                                courseId={courseId}
                                evalId={evalId}
                                estado={getFileEstado(file)}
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
                <TableFooter>
                    <span>
                        Mostrando <strong className="tabular-nums font-semibold text-heading">{filteredFiles.length}</strong> de{' '}
                        <strong className="tabular-nums font-semibold text-heading">{files.length}</strong> archivos
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            aria-label="Página anterior"
                            className="p-1 rounded text-placeholder hover:text-heading disabled:opacity-40"
                            disabled
                        >
                            <ChevronLeftIcon size={16} />
                        </button>
                        <button
                            type="button"
                            aria-label="Página siguiente"
                            className="p-1 rounded text-placeholder hover:text-heading disabled:opacity-40"
                            disabled
                        >
                            <ChevronRightIcon size={16} />
                        </button>
                    </div>
                </TableFooter>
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
