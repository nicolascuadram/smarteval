import { useState } from 'react';
import type {
    DocumentoPlantillaJSON,
    BloqueDocumento,
} from '../../../../types/template.types';
import { feedback } from '../../../../utils/feedback';

export const computeSnapshot = (t: string, doc: DocumentoPlantillaJSON): string => {
    return JSON.stringify({
        titulo: t.trim(),
        documento: {
            ...doc,
            titulo_documento: t.trim() || 'Documento de Evaluación',
        },
    });
};

export const useTemplateDocument = (initialData: DocumentoPlantillaJSON) => {
    const [documento, setDocumento] = useState<DocumentoPlantillaJSON>(initialData);
    const [titulo, setTitulo] = useState(
        initialData.titulo_documento || 'Documento de Evaluación'
    );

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

    return {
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
    };
};
