export type FooterVariant = 'hidden' | 'main';

export function getFooterVariant(pathname: string): FooterVariant {
    if (pathname.startsWith('/docente')) return 'hidden';
    if (pathname.startsWith('/admin')) return 'hidden';
    if (pathname.startsWith('/estudiante')) return 'hidden';
    return 'main';
}