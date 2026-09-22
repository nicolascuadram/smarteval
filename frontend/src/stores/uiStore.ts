import { atom } from 'nanostores';

const STORAGE_KEY = 'smarteval_sidebar_collapsed';

const getInitialCollapsed = (): boolean => {
    if (typeof window === 'undefined') return false;
    try {
        return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
        return false;
    }
};

export const $sidebarCollapsed = atom<boolean>(getInitialCollapsed());

export const toggleSidebar = () => {
    const next = !$sidebarCollapsed.get();
    $sidebarCollapsed.set(next);
    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem(STORAGE_KEY, String(next));
        } catch (e) {
            console.warn('[uiStore] No se pudo persistir estado del sidebar en localStorage:', e);
        }
    }
};

export const setSidebarCollapsed = (collapsed: boolean) => {
    $sidebarCollapsed.set(collapsed);
    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem(STORAGE_KEY, String(collapsed));
        } catch (e) {
            console.warn('[uiStore] No se pudo persistir estado del sidebar en localStorage:', e);
        }
    }
};
