import React from 'react';
import { useStore } from '@nanostores/react';
import { $feedbacks, dismissFeedback, type FeedbackType } from '@core/stores/feedbackStore';
import { CircleCheckIcon, AlertCircleIcon, InfoIcon, XIcon } from '@components/icons/react/Icons';

export const FeedbackContainer: React.FC = () => {
    const feedbacks = useStore($feedbacks);

    if (feedbacks.length === 0) return null;

    const renderIcon = (type: FeedbackType) => {
        switch (type) {
            case 'success':
                return (
                    <div className="w-6 h-6 rounded-full bg-success/15 text-success flex items-center justify-center shrink-0">
                        <CircleCheckIcon size={16} />
                    </div>
                );
            case 'error':
                return (
                    <div className="w-6 h-6 rounded-full bg-error/15 text-error flex items-center justify-center shrink-0">
                        <AlertCircleIcon size={16} />
                    </div>
                );
            case 'info':
            default:
                return (
                    <div className="w-6 h-6 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
                        <InfoIcon size={16} />
                    </div>
                );
        }
    };

    const getCardStyles = (type: FeedbackType) => {
        switch (type) {
            case 'success':
                return 'bg-success-bg border-success-border text-success shadow-md';
            case 'error':
                return 'bg-error-bg border-error-border text-error shadow-md';
            case 'info':
            default:
                return 'bg-tertiary border-secondary text-primary shadow-md';
        }
    };

    return (
        <aside
            aria-live="polite"
            aria-label="Notificaciones del sistema"
            className="fixed z-50 pointer-events-none inset-x-4 bottom-4 sm:inset-x-auto sm:right-6 sm:bottom-6 flex flex-col gap-2.5 max-w-none sm:max-w-md sm:w-96"
        >
            {feedbacks.map((f) => {
                const styles = getCardStyles(f.type);
                return (
                    <div
                        key={f.id}
                        role="alert"
                        className={`pointer-events-auto rounded-2xl border p-4 flex items-start gap-3.5 backdrop-blur-xs transition-all duration-200 ${styles} ${
                            f.isExiting
                                ? 'opacity-0 translate-y-2 scale-95'
                                : 'animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-5 fade-in duration-200'
                        }`}
                    >
                        {renderIcon(f.type)}

                        <div className="flex-1 min-w-0 pr-1">
                            <h4 className="text-xs sm:text-sm font-bold leading-tight">
                                {f.title}
                            </h4>
                            {f.message && (
                                <p className="text-micro sm:text-xs mt-1 opacity-90 leading-snug">
                                    {f.message}
                                </p>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => dismissFeedback(f.id)}
                            className="w-7 h-7 flex items-center justify-center -mr-1 -mt-1 rounded-lg text-current opacity-70 hover:opacity-100 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-current transition-all cursor-pointer shrink-0"
                            title="Cerrar notificación"
                            aria-label="Cerrar notificación"
                        >
                            <XIcon size={14} />
                        </button>
                    </div>
                );
            })}
        </aside>
    );
};
