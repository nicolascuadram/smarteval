import React from 'react';
import type { BloqueDocumento } from '../../../../types/template.types';
import { BlockItemRenderer } from './BlockItemRenderer';
import { AddBlockMenu } from '../AddBlockMenu';

interface BlockEditorListProps {
    bloques: BloqueDocumento[];
    viewMode: 'EDITOR' | 'SPLIT' | 'PREVIEW';
    onUpdateBlock: (index: number, updated: any) => void;
    onMoveBlock: (index: number, direction: 'UP' | 'DOWN') => void;
    onDuplicateBlock: (index: number) => void;
    onDeleteBlock: (index: number) => void;
    onTogglePageBreak: (index: number) => void;
    onAddBlock: (newBlock: BloqueDocumento) => void;
}

export const BlockEditorList: React.FC<BlockEditorListProps> = ({
    bloques,
    viewMode,
    onUpdateBlock,
    onMoveBlock,
    onDuplicateBlock,
    onDeleteBlock,
    onTogglePageBreak,
    onAddBlock,
}) => {
    return (
        <div
            className={`h-full overflow-y-auto space-y-4 pr-2 pb-16 custom-scrollbar ${
                viewMode === 'SPLIT' ? 'lg:col-span-6' : 'w-full max-w-4xl mx-auto'
            }`}
        >
            {bloques.map((bloque, index) => (
                <BlockItemRenderer
                    key={bloque.id}
                    bloque={bloque}
                    index={index}
                    totalBloques={bloques.length}
                    onUpdate={onUpdateBlock}
                    onMoveUp={() => onMoveBlock(index, 'UP')}
                    onMoveDown={() => onMoveBlock(index, 'DOWN')}
                    onDuplicate={() => onDuplicateBlock(index)}
                    onDelete={() => onDeleteBlock(index)}
                    onTogglePageBreak={() => onTogglePageBreak(index)}
                />
            ))}

            {/* Menú para agregar más bloques */}
            <AddBlockMenu onAddBlock={onAddBlock} />
        </div>
    );
};
