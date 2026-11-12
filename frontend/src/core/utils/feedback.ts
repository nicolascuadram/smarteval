import { addFeedback, type FeedbackType, type FeedbackItem } from '@core/stores/feedbackStore';

export type { FeedbackType };
export type FeedbackEventDetail = FeedbackItem;

export const FEEDBACK_EVENT_NAME = 'smarteval:feedback';

export class FeedbackManager {
    /**
     * Emite un mensaje de éxito (Fondo verde claro)
     */
    static success(title: string, message?: string, duration: number = 4000): void {
        addFeedback({
            type: 'success',
            title,
            message,
            duration,
        });
    }

    /**
     * Emite un mensaje de error o fallo (Fondo rojo claro)
     */
    static error(title: string, message?: string, duration: number = 5000): void {
        addFeedback({
            type: 'error',
            title,
            message,
            duration,
        });
    }

    /**
     * Emite un mensaje informativo (Fondo azul claro)
     */
    static info(title: string, message?: string, duration: number = 4000): void {
        addFeedback({
            type: 'info',
            title,
            message,
            duration,
        });
    }

    /**
     * Emite un mensaje de advertencia (Fondo amarillo claro)
     */
    static warning(title: string, message?: string, duration: number = 4500): void {
        addFeedback({
            type: 'warning',
            title,
            message,
            duration,
        });
    }
}

export const feedback = FeedbackManager;
