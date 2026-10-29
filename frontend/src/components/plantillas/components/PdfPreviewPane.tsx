import React from 'react';
import { PdfViewerSkeleton } from '../pdf/PdfViewerSkeleton';

// Carga perezosa del visor de PDF.js para no penalizar el bundle inicial
const PdfCanvasViewer = React.lazy(() =>
    import('../pdf/PdfCanvasViewer').then((m) => ({ default: m.PdfCanvasViewer }))
);

interface PdfPreviewPaneProps {
    viewMode: 'EDITOR' | 'SPLIT' | 'PREVIEW';
    previewBlob: Blob | null;
    previewLoading: boolean;
}

export const PdfPreviewPane: React.FC<PdfPreviewPaneProps> = ({
    viewMode,
    previewBlob,
    previewLoading,
}) => {
    return (
        <div
            className={`h-full flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-md ${
                viewMode === 'SPLIT' ? 'lg:col-span-6' : 'w-full max-w-4xl mx-auto'
            }`}
        >
            <React.Suspense fallback={<PdfViewerSkeleton />}>
                <PdfCanvasViewer
                    blob={previewBlob}
                    loading={previewLoading}
                />
            </React.Suspense>
        </div>
    );
};
