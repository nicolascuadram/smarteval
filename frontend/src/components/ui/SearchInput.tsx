import React from 'react';
import { SearchIcon, XIcon } from '@components/icons/react/Icons';

export interface SearchInputProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    maxWidth?: string;
    className?: string;
    autoFocus?: boolean;
    name?: string;
    id?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({
    value,
    onChange,
    placeholder = 'Buscar...',
    maxWidth = 'max-w-md',
    className = '',
    autoFocus = false,
    name = 'search',
    id,
}) => {
    return (
        <div className={`relative flex-1 ${maxWidth} ${className}`}>
            <SearchIcon
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-placeholder pointer-events-none"
            />
            <input
                type="text"
                id={id}
                name={name}
                placeholder={placeholder}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                autoFocus={autoFocus}
                aria-label={placeholder}
                className="w-full h-10 bg-surface border border-border rounded-xl pl-10 pr-9 py-2 text-sm text-heading placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-primary shadow-xs transition-all"
            />
            {value && (
                <button
                    type="button"
                    onClick={() => onChange('')}
                    className="absolute w-7 h-7 flex items-center justify-center right-2 top-1/2 -translate-y-1/2 text-placeholder hover:text-heading hover:bg-tertiary rounded-lg focus-visible:outline-2 focus-visible:outline-primary transition-colors cursor-pointer"
                    title="Limpiar búsqueda"
                    aria-label="Limpiar búsqueda"
                >
                    <XIcon size={14} />
                </button>
            )}
        </div>
    );
};
