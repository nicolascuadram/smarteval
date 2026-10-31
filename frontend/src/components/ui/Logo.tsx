import React from 'react';
import { GraduationCapIcon } from '@components/icons/react/Icons';

export type LogoSize = 'sm' | 'md' | 'lg' | 'xl';
export type LogoMode = 'full' | 'icon' | 'text';
export type LogoVariant = 'badge' | 'solid' | 'bare';

export interface LogoProps {
    size?: LogoSize;
    mode?: LogoMode;
    variant?: LogoVariant;
    subtitle?: string;
    href?: string;
    className?: string;
    'aria-label'?: string;
}

const SIZE_CONFIG = {
    sm: {
        container: 'w-7 h-7 rounded-lg',
        iconSize: 16,
        text: 'text-base font-bold',
        gap: 'gap-2',
        subtitle: 'text-badge',
    },
    md: {
        container: 'w-9 h-9 rounded-xl',
        iconSize: 20,
        text: 'text-lg font-bold',
        gap: 'gap-2.5',
        subtitle: 'text-badge',
    },
    lg: {
        container: 'w-12 h-12 rounded-2xl',
        iconSize: 26,
        text: 'text-2xl font-bold',
        gap: 'gap-3',
        subtitle: 'text-micro',
    },
    xl: {
        container: 'w-14 h-14 rounded-2xl',
        iconSize: 32,
        text: 'text-3xl font-extrabold',
        gap: 'gap-3.5',
        subtitle: 'text-xs',
    },
};

export const Logo: React.FC<LogoProps> = ({
    size = 'md',
    mode = 'full',
    variant = 'badge',
    subtitle,
    href,
    className = '',
    'aria-label': ariaLabel,
}) => {
    const config = SIZE_CONFIG[size];

    const getEmblemClasses = () => {
        if (variant === 'bare') {
            return 'text-primary shrink-0';
        }
        if (variant === 'solid') {
            return `${config.container} bg-primary text-white shadow-xs flex items-center justify-center shrink-0`;
        }
        // variant === 'badge'
        return `${config.container} bg-primary/10 text-primary flex items-center justify-center shrink-0 ${
            href ? 'group-hover:bg-primary group-hover:text-white transition-all duration-200' : ''
        }`;
    };

    const renderEmblem = () => {
        if (mode === 'text') return null;

        if (variant === 'bare') {
            return <GraduationCapIcon size={config.iconSize} className="text-primary shrink-0" />;
        }

        return (
            <div className={getEmblemClasses()}>
                <GraduationCapIcon size={config.iconSize} />
            </div>
        );
    };

    const renderWordmark = () => {
        if (mode === 'icon') return null;

        return (
            <div className="flex flex-col">
                <span className={`${config.text} tracking-tight leading-none text-heading`}>
                    SmartEval
                </span>
                {subtitle && (
                    <span className={`${config.subtitle} text-neutral font-medium uppercase tracking-wider leading-none mt-1`}>
                        {subtitle}
                    </span>
                )}
            </div>
        );
    };

    const content = (
        <>
            {renderEmblem()}
            {renderWordmark()}
        </>
    );

    const baseClasses = `inline-flex items-center ${config.gap} select-none ${className}`;

    if (href) {
        return (
            <a
                href={href}
                className={`group ${baseClasses} no-underline rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2`}
                aria-label={ariaLabel || (subtitle ? `SmartEval — ${subtitle}` : 'SmartEval — Inicio')}
            >
                {content}
            </a>
        );
    }

    return (
        <div className={baseClasses} role="img" aria-label={ariaLabel || 'SmartEval Logo'}>
            {content}
        </div>
    );
};

export default Logo;
