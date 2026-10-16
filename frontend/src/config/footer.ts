export type FooterVariant = 'hidden' | 'main';

export function getFooterVariant(pathname: string): FooterVariant {
    if (pathname.startsWith('/docente')) return 'hidden';
    if (pathname.startsWith('/admin')) return 'hidden';
    if (pathname.startsWith('/estudiante')) return 'hidden';
    if (pathname.startsWith('/auth')) return 'hidden';
    if (pathname.startsWith('/escaner')) return 'hidden';
    if (pathname.startsWith('/e/') || pathname === '/e') return 'hidden';
    return 'main';
}