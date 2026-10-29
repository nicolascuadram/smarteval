import { atom } from 'nanostores';

const STORAGE_KEY = 'smarteval_sidebar_collapsed';

export const $sidebarCollapsed = atom<boolean>(false);

export const initSidebarState = () => {
    if (typeof window !== 'undefined') {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved !== null) {
                $sidebarCollapsed.set(saved === 'true');
            }
        } catch {
            // ignore
        }
    }
};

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
