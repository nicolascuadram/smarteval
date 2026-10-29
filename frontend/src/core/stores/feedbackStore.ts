import { atom } from 'nanostores';

export type FeedbackType = 'success' | 'error' | 'info' | 'warning';

export interface FeedbackItem {
    id: string;
    type: FeedbackType;
    title: string;
    message?: string;
    duration?: number;
    isExiting?: boolean;
}

export const $feedbacks = atom<FeedbackItem[]>([]);

/**
 * Elimina inmediatamente el toast del store por su ID.
 */
export const removeFeedback = (id: string) => {
    $feedbacks.set($feedbacks.get().filter((f) => f.id !== id));
};

/**
 * Inicia la animación de salida y elimina el toast tras 200ms.
 */
export const dismissFeedback = (id: string) => {
    $feedbacks.set(
        $feedbacks.get().map((f) => (f.id === id ? { ...f, isExiting: true } : f))
    );
    setTimeout(() => {
        removeFeedback(id);
    }, 200);
};

/**
 * Agrega un nuevo mensaje de feedback y programa su cierre automático.
 */
export const addFeedback = (item: Omit<FeedbackItem, 'id' | 'isExiting'>): string => {
    const id = Math.random().toString(36).substring(2, 9);
    const duration = item.duration ?? (item.type === 'error' ? 5000 : 4000);

    const newItem: FeedbackItem = {
        ...item,
        id,
        duration,
        isExiting: false,
    };

    $feedbacks.set([...$feedbacks.get(), newItem]);

    if (duration > 0) {
        setTimeout(() => {
            dismissFeedback(id);
        }, duration);
    }

    return id;
};
