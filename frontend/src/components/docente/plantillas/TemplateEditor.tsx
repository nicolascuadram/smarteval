import '../../../utils/bufferPolyfill';
import React, { useState } from 'react';
import type { DocumentoPlantillaJSON } from '../../../types/template.types';
import type {
    TipoDocumentoAcademico,
    QrCornerPosition,
    Archivo,
    EstadoVisibilidadArchivo,
} from '../../../types/database.types';

// Custom Hooks
import { useTemplateDocument } from './hooks/useTemplateDocument';
import { useTemplateAutoSave } from './hooks/useTemplateAutoSave';
import { useTemplatePdfPreview } from './hooks/useTemplatePdfPreview';

// Subcomponentes Visuales
import { TemplateHeader } from './components/TemplateHeader';
import { BlockEditorList } from './components/BlockEditorList';
import { PdfPreviewPane } from './components/PdfPreviewPane';
import { DraftRecoveryBanner } from './DraftRecoveryBanner';
import { UnsavedChangesModal } from './modals/UnsavedChangesModal';
import { GenerarInstrumentoModal } from '../ia/modals/GenerarInstrumentoModal';
import { formatDraftAge } from '../../../utils/templateDraftStorage';

interface TemplateEditorProps {
    evalId: string;
    courseId: string;
    evalUrl: string;
    initialData: DocumentoPlantillaJSON;
    archivoId?: string;
    existingFile?: Archivo;
    courseName?: string;
}

export const TemplateEditor: React.FC<TemplateEditorProps> = ({
    evalId,
    courseId,
    evalUrl,
    initialData,
    archivoId,
    existingFile,
    courseName,
}) => {
    const [viewMode, setViewMode] = useState<'EDITOR' | 'SPLIT' | 'PREVIEW'>('SPLIT');

    // Opciones de exportación y visibilidad
    const defaultTipoDoc: TipoDocumentoAcademico =
        initialData.tipo_plantilla === 'PRUEBA' ? 'DOCUMENTO' : 'INSTRUMENTO';
    const [tipoDoc] = useState<TipoDocumentoAcademico>(
        existingFile?.tipo_documento || defaultTipoDoc
    );
    const [injectQr] = useState(existingFile?.qr_inyectado || false);
    const [qrPosition] = useState<QrCornerPosition>('TOP_RIGHT');
    const [estadoVisibilidad, setEstadoVisibilidad] = useState<EstadoVisibilidadArchivo>(
        existingFile?.estado_visibilidad || 'OCULTO'
    );

    // 1. Gestión del documento y operaciones sobre bloques
    const {
        documento,
        setDocumento,
        titulo,
        setTitulo,
        handleUpdateBlock,
        handleTogglePageBreak,
        handleMoveBlock,
        handleDuplicateBlock,
        handleDeleteBlock,
        handleAddBlock,
    } = useTemplateDocument(initialData);

    // 2. Persistencia, auto-backup en localStorage, guardado inicial y guardias de navegación
    const {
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
    } = useTemplateAutoSave({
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
    });

    // 3. Previsualización PDF en memoria con debounce y descarga local
    const { previewBlob, previewLoading, handleDownloadDraft } = useTemplatePdfPreview({
        documento,
        viewMode,
    });

    const [isInstrumentModalOpen, setIsInstrumentModalOpen] = useState(false);

    return (
        <div className="flex flex-col h-full gap-3 overflow-hidden">
            {/* Barra Superior de Herramientas y Navegación */}
            <TemplateHeader
                titulo={titulo}
                courseName={courseName}
                viewMode={viewMode}
                isDirty={isDirty}
                isInitialSaving={isInitialSaving}
                saving={saving}
                estadoVisibilidad={estadoVisibilidad}
                onEstadoVisibilidadChange={setEstadoVisibilidad}
                isEvaluationDoc={documento.tipo_plantilla === 'PRUEBA' || tipoDoc === 'DOCUMENTO'}
                onGenerateInstrument={() => setIsInstrumentModalOpen(true)}
                onNavigateBack={handleNavigateBack}
                onTituloChange={setTitulo}
                onViewModeChange={setViewMode}
                onDownload={() => handleDownloadDraft(titulo)}
                onSave={handleSaveDocument}
            />

            {/* Banner de Recuperación de Borrador Local si existe */}
            {recoveredDraft && (
                <DraftRecoveryBanner
                    draftAge={formatDraftAge(recoveredDraft.timestamp)}
                    onRestore={handleRestoreDraft}
                    onDiscard={handleDiscardRecoveredDraft}
                />
            )}

            {/* Cuerpo del Editor: Vista de Bloques o Split */}
            <div className={`flex-1 min-h-0 grid gap-4 ${viewMode === 'SPLIT' ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
                {/* Columna de Edición de Bloques */}
                {viewMode !== 'PREVIEW' && (
                    <BlockEditorList
                        bloques={documento.bloques}
                        viewMode={viewMode}
                        onUpdateBlock={handleUpdateBlock}
                        onMoveBlock={handleMoveBlock}
                        onDuplicateBlock={handleDuplicateBlock}
                        onDeleteBlock={handleDeleteBlock}
                        onTogglePageBreak={handleTogglePageBreak}
                        onAddBlock={handleAddBlock}
                    />
                )}

                {/* Columna de Vista Previa PDF en Vivo */}
                {viewMode !== 'EDITOR' && (
                    <PdfPreviewPane
                        viewMode={viewMode}
                        previewBlob={previewBlob}
                        previewLoading={previewLoading}
                    />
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

            {/* Modal para Generar Instrumento IA encadenado a partir de esta evaluación */}
            <GenerarInstrumentoModal
                isOpen={isInstrumentModalOpen}
                onClose={() => setIsInstrumentModalOpen(false)}
                courseId={courseId}
                evalId={evalId}
                evalTitle={titulo || 'Evaluación'}
                files={existingFile ? [existingFile] : []}
                preselectedDocId={archivoId}
                preselectedDocJson={documento}
            />
        </div>
    );
};
