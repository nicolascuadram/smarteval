export type NavbarVariant = 'hidden' | 'minimal' | 'student' | 'main';

export function getNavbarVariant(pathname: string): NavbarVariant {
    if (pathname.startsWith('/docente')) return 'hidden';
    if (pathname.startsWith('/admin')) return 'hidden';
    if (pathname.startsWith('/estudiante')) return 'hidden';
    if (pathname.startsWith('/auth')) return 'minimal';
    if (pathname.startsWith('/escaner')) return 'minimal';
    if (pathname.startsWith('/e/') || pathname === '/e') return 'minimal';
    return 'main';
}