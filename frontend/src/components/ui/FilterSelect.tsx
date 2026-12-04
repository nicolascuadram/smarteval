import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { CheckIcon, ChevronDownIcon } from '@components/icons/react/Icons';

export interface FilterSelectOption {
    value: string;
    label: string;
}

export interface FilterSelectProps {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    options: FilterSelectOption[];
    icon?: React.ReactNode;
    ariaLabel: string;
    disabled?: boolean;
    className?: string;
    align?: 'left' | 'right';
}

export const FilterSelect: React.FC<FilterSelectProps> = ({
    id,
    value,
    onChange,
    options,
    icon,
    ariaLabel,
    disabled = false,
    className = '',
    align = 'right',
}) => {
    const [open, setOpen] = useState(false);
    const [placement, setPlacement] = useState<'down' | 'up'>('down');
    const [maxMenuHeight, setMaxMenuHeight] = useState<number>(256);
    const containerRef = useRef<HTMLDivElement>(null);
    const autoId = useId();
    const listboxId = `${id || autoId}-listbox`;

    const selectedOption = options.find((opt) => opt.value === value) || options[0];

    const updateMenuPosition = useCallback(() => {
        if (!containerRef.current || typeof window === 'undefined') return;
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom - 12;
        const spaceAbove = rect.top - 12;
        const neededHeight = Math.min(268, options.length * 38 + 16);
        const shouldFlipUp = spaceBelow < neededHeight && spaceAbove > spaceBelow;

        setPlacement(shouldFlipUp ? 'up' : 'down');
        const availableSpace = shouldFlipUp ? spaceAbove : spaceBelow;
        setMaxMenuHeight(Math.min(256, Math.max(120, Math.floor(availableSpace - 8))));
    }, [options.length]);

    useLayoutEffect(() => {
        if (!open) return;
        updateMenuPosition();
    }, [open, updateMenuPosition]);

    useEffect(() => {
        if (!open) return;

        const handlePointerDown = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };

        window.addEventListener('resize', updateMenuPosition);
        window.addEventListener('scroll', updateMenuPosition, true);
        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('resize', updateMenuPosition);
            window.removeEventListener('scroll', updateMenuPosition, true);
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, updateMenuPosition]);

    const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
        if (disabled || options.length === 0) return;

        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) {
                setOpen(true);
                return;
            }
            const currentIndex = Math.max(
                0,
                options.findIndex((opt) => opt.value === value)
            );
            const nextIndex =
                event.key === 'ArrowDown'
                    ? (currentIndex + 1) % options.length
                    : (currentIndex - 1 + options.length) % options.length;
            onChange(options[nextIndex].value);
        }
    };

    return (
        <div ref={containerRef} className={`relative ${className}`}>
            <button
                type="button"
                id={id}
                disabled={disabled}
                onClick={() => setOpen((prev) => !prev)}
                onKeyDown={handleTriggerKeyDown}
                aria-label={ariaLabel}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={listboxId}
                className={`h-10 w-full px-3.5 rounded-xl bg-surface border text-sm font-medium text-heading shadow-xs hover:bg-tertiary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary inline-flex items-center justify-between gap-3 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    open ? 'border-primary ring-2 ring-primary/20' : 'border-border'
                }`}
            >
                <span className="flex items-center gap-2 min-w-0">
                    {icon && <span className="text-placeholder shrink-0 flex items-center">{icon}</span>}
                    <span className="truncate">{selectedOption?.label || ''}</span>
                </span>
                <ChevronDownIcon
                    size={16}
                    className={`shrink-0 transition-transform duration-200 ${
                        open ? 'rotate-180 text-primary' : 'text-neutral'
                    }`}
                />
            </button>

            {open && (
                <div
                    id={listboxId}
                    role="listbox"
                    aria-label={ariaLabel}
                    style={{ maxHeight: `${maxMenuHeight}px` }}
                    className={`absolute min-w-full w-max max-w-[300px] overflow-y-auto bg-surface border border-border rounded-xl shadow-lg p-1.5 z-30 flex flex-col gap-0.5 ${
                        placement === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                    } ${align === 'left' ? 'left-0' : 'right-0'}`}
                >
                    {options.map((opt) => {
                        const isSelected = opt.value === value;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => {
                                    onChange(opt.value);
                                    setOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left text-xs sm:text-sm rounded-lg transition-colors cursor-pointer ${
                                    isSelected
                                        ? 'bg-primary/10 text-primary font-semibold'
                                        : 'text-body font-medium hover:bg-tertiary hover:text-heading'
                                }`}
                            >
                                <span className="truncate">{opt.label}</span>
                                {isSelected && <CheckIcon size={14} className="shrink-0 text-primary" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
