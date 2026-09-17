import { useState, useEffect, useRef } from 'react';
import type { DocumentoPlantillaJSON } from '../../../../types/template.types';
import { TemplateService } from '../../../../services/TemplateService';

interface UseTemplatePdfPreviewProps {
    documento: DocumentoPlantillaJSON;
    viewMode: 'EDITOR' | 'SPLIT' | 'PREVIEW';
}

export const useTemplatePdfPreview = ({
    documento,
    viewMode,
}: UseTemplatePdfPreviewProps) => {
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

    // Actualizar vista previa cuando cambian los datos (con debounce de 600ms)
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

    // Descargar borrador localmente en el navegador
    const handleDownloadDraft = async (titulo: string) => {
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

    return {
        previewBlob,
        previewLoading,
        handleDownloadDraft,
        refreshPreview,
    };
};
