import React, { useState, useEffect, useCallback } from 'react';
import { FEEDBACK_EVENT_NAME, type FeedbackEventDetail, type FeedbackType } from '../../utils/feedback';
import { CircleCheckIcon, XIcon } from '../icons/react/Icons';

interface FeedbackItem extends FeedbackEventDetail {
    isExiting?: boolean;
}

export const FeedbackContainer: React.FC = () => {
    const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);

    const removeFeedback = useCallback((id: string) => {
        setFeedbacks((prev) =>
            prev.map((f) => (f.id === id ? { ...f, isExiting: true } : f))
        );

        setTimeout(() => {
            setFeedbacks((prev) => prev.filter((f) => f.id !== id));
        }, 200);
    }, []);

    useEffect(() => {
        const handleFeedback = (e: Event) => {
            const customEvent = e as CustomEvent<FeedbackEventDetail>;
            const newFeedback: FeedbackItem = { ...customEvent.detail, isExiting: false };

            setFeedbacks((prev) => [...prev, newFeedback]);

            const duration = newFeedback.duration || 4000;
            setTimeout(() => {
                removeFeedback(newFeedback.id);
            }, duration);
        };

        window.addEventListener(FEEDBACK_EVENT_NAME, handleFeedback);
        return () => {
            window.removeEventListener(FEEDBACK_EVENT_NAME, handleFeedback);
        };
    }, [removeFeedback]);

    if (feedbacks.length === 0) return null;

    const renderIcon = (type: FeedbackType) => {
        switch (type) {
            case 'success':
                return (
                    <div className="w-6 h-6 rounded-full bg-[#10B981]/15 text-[#10B981] flex items-center justify-center shrink-0">
                        <CircleCheckIcon size={16} />
                    </div>
                );
            case 'error':
                return (
                    <div className="w-6 h-6 rounded-full bg-[#EF4444]/15 text-[#EF4444] flex items-center justify-center shrink-0">
                        <XIcon size={14} />
                    </div>
                );
            case 'info':
            default:
                return (
                    <div className="w-6 h-6 rounded-full bg-[#3B82F6]/15 text-[#3B82F6] flex items-center justify-center shrink-0 font-bold text-xs">
                        i
                    </div>
                );
        }
    };

    const getCardStyles = (type: FeedbackType) => {
        switch (type) {
            case 'success':
                return 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] shadow-md shadow-[#10B981]/5';
            case 'error':
                return 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] shadow-md shadow-[#EF4444]/5';
            case 'info':
            default:
                return 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E40AF] shadow-md shadow-[#3B82F6]/5';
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
                                <p className="text-[11px] sm:text-xs mt-1 opacity-90 leading-snug">
                                    {f.message}
                                </p>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => removeFeedback(f.id)}
                            className="p-1 -mr-1 -mt-1 rounded-lg text-current opacity-60 hover:opacity-100 hover:bg-black/5 transition-all cursor-pointer shrink-0"
                            title="Cerrar notificación"
                        >
                            <XIcon size={14} />
                        </button>
                    </div>
                );
            })}
        </aside>
    );
};
