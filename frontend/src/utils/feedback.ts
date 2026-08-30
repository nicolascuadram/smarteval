export type FeedbackType = 'success' | 'error' | 'info';

export interface FeedbackEventDetail {
    id: string;
    type: FeedbackType;
    title: string;
    message?: string;
    duration?: number;
}

export const FEEDBACK_EVENT_NAME = 'smarteval:feedback';

export class FeedbackManager {
    /**
     * Emite un mensaje de éxito (Fondo verde claro)
     */
    static success(title: string, message?: string, duration: number = 4000): void {
        this.emit({
            id: Math.random().toString(36).substring(2, 9),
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
        this.emit({
            id: Math.random().toString(36).substring(2, 9),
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
        this.emit({
            id: Math.random().toString(36).substring(2, 9),
            type: 'info',
            title,
            message,
            duration,
        });
    }

    private static emit(detail: FeedbackEventDetail): void {
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent<FeedbackEventDetail>(FEEDBACK_EVENT_NAME, { detail }));
        }
    }
}

export const feedback = FeedbackManager;
