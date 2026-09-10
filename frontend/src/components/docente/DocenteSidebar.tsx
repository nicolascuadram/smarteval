import React, { useState, useEffect } from 'react';
import {
    GraduationCapIcon,
    PanelLeftCloseIcon,
    HouseIcon,
    LayoutGridIcon,
    ChartColumnIcon,
    FolderIcon,
    UsersIcon,
    LibraryBigIcon,
    FileSlidersIcon,
    AstroidIcon,
    SettingsIcon,
    CircleUserRoundIcon,
} from '../icons/react/Icons';
import { AuthService } from '../../services/AuthService';
import { feedback } from '../../utils/feedback';
import type { Usuario } from '../../types/database.types';

export type SidebarContext = 'global' | 'curso' | 'evaluacion';

interface DocenteSidebarProps {
    context?: SidebarContext;
    activeTab?: string;
    courseId?: string;
    evalId?: string;
    currentPath?: string;
    initialUser?: Usuario | null;
}

export const DocenteSidebar: React.FC<DocenteSidebarProps> = ({
    context = 'global',
    activeTab = 'cursos',
    courseId = '',
    evalId = '',
    currentPath = '',
    initialUser = null,
}) => {
    const [user, setUser] = useState<Usuario | null>(initialUser);
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isHeaderHovered, setIsHeaderHovered] = useState(false);
    const [showUserMenu, setShowUserMenu] = useState(false);

    useEffect(() => {
        if (!user) {
            AuthService.getUserProfile().then((profile) => {
                if (profile) setUser(profile);
            });
        }
    }, [user]);

    const handleSignOut = async () => {
        try {
            await AuthService.signOut();
            feedback.info('Sesión cerrada', 'Has cerrado sesión correctamente.');
            window.location.href = '/auth';
        } catch (error) {
            console.error('Error al cerrar sesión:', error);
        }
    };

    // Construcción de items según el contexto
    const getNavItems = () => {
        if (context === 'evaluacion' && courseId && evalId) {
            return [
                {
                    id: 'inicio',
                    label: 'Inicio',
                    href: `/docente/curso/${courseId}/evaluacion/${evalId}`,
                    icon: HouseIcon,
                },
                {
                    id: 'archivos',
                    label: 'Archivos',
                    href: `/docente/curso/${courseId}/evaluacion/${evalId}`,
                    icon: FileSlidersIcon,
                },
                /* {
                    id: 'plantillas',
                    label: 'Plantillas',
                    href: `#`,
                    icon: FileSlidersIcon,
                },
                {
                    id: 'ia',
                    label: 'Generar con IA',
                    href: `#`,
                    icon: AstroidIcon,
                }, */
            ];
        }

        if (context === 'curso' && courseId) {
            return [
                {
                    id: 'inicio',
                    label: 'Inicio',
                    href: `/docente/curso/${courseId}/evaluaciones`,
                    icon: HouseIcon,
                },
                {
                    id: 'evaluaciones',
                    label: 'Evaluaciones',
                    href: `/docente/curso/${courseId}/evaluaciones`,
                    icon: FolderIcon,
                },
                {
                    id: 'gestores',
                    label: 'Gestores',
                    href: `#`,
                    icon: UsersIcon,
                },
                {
                    id: 'contexto',
                    label: 'Contexto del Curso',
                    href: `#`,
                    icon: LibraryBigIcon,
                },
            ];
        }

        // Global default
        return [
            {
                id: 'inicio',
                label: 'Inicio',
                href: '/docente/cursos',
                icon: HouseIcon,
            },
            {
                id: 'cursos',
                label: 'Cursos',
                href: '/docente/cursos',
                icon: LayoutGridIcon,
            },
            {
                id: 'metricas',
                label: 'Métricas',
                href: '#',
                icon: ChartColumnIcon,
            },
        ];
    };

    const navItems = getNavItems();
    const displayName = user?.nombre_completo ? `Prof. ${user.nombre_completo.split(' ')[0]}` : 'Prof. Docente';

    return (
        <aside
            className={`h-screen sticky top-0 bg-white border-r border-border flex flex-col justify-between transition-all duration-300 z-40 ${isCollapsed ? 'w-20' : 'w-64'
                }`}
        >
            {/* Header del Sidebar */}
            <div>
                <div className='min-h-20 h-20'>
                    {isCollapsed ? (
                        <div className="flex items-center justify-center py-4.5 border-b border-border/50 min-h-20 h-20">
                            <button
                                onClick={() => {
                                    setIsCollapsed(false);
                                    setIsHeaderHovered(false);
                                }}
                                onMouseEnter={() => setIsHeaderHovered(true)}
                                onMouseLeave={() => setIsHeaderHovered(false)}
                                className="relative rounded-xl hover:bg-tertiary text-primary transition-colors flex items-center justify-center cursor-pointer w-11 h-11"
                                title="Expandir menú"
                                aria-label="Expandir menú"
                            >
                                <div className={`transition-all duration-200 ${isHeaderHovered ? 'opacity-0 scale-75 pointer-events-none' : 'opacity-100 scale-100'}`}>
                                    <GraduationCapIcon size={28} className="text-primary shrink-0" />
                                </div>
                                <div className={`absolute inset-0 flex items-center justify-center transition-all duration-200 ${isHeaderHovered ? 'opacity-100 scale-100' : 'opacity-0 scale-75 pointer-events-none'}`}>
                                    <PanelLeftCloseIcon size={22} className="rotate-180 text-neutral hover:text-heading shrink-0" />
                                </div>
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center justify-between px-6 py-6 border-b border-border/50 min-h-20 h-20">
                            <a href="/docente/cursos" className="flex items-center gap-2.5 no-underline text-heading">
                                <GraduationCapIcon size={28} className="text-primary shrink-0" />
                                <span className="text-xl font-bold tracking-tight text-heading">SmartEval</span>
                            </a>
                            <button
                                onClick={() => setIsCollapsed(true)}
                                className="text-neutral hover:text-heading p-1.5 rounded-lg hover:bg-tertiary transition-colors cursor-pointer"
                                title="Colapsar menú"
                                aria-label="Colapsar menú"
                            >
                                <PanelLeftCloseIcon size={22} />
                            </button>
                        </div>
                    )}
                </div>

                {/* Navegación Principal */}
                <nav className="p-4 flex flex-col gap-1.5">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;

                        return (
                            <a
                                key={item.id}
                                href={item.href}
                                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all no-underline ${isActive
                                    ? 'bg-secondary/40 text-primary font-semibold'
                                    : 'text-neutral hover:bg-tertiary/80 hover:text-heading'
                                    } ${isCollapsed ? 'justify-center' : ''}`}
                            >
                                <Icon size={20} className={isActive ? 'text-primary' : 'text-neutral'} />
                                {!isCollapsed && (
                                    <span className="flex-1 truncate">{item.label}</span>
                                )}
                            </a>
                        );
                    })}
                </nav>
            </div>

            {/* Footer del Sidebar: Configuración y Perfil */}
            <div className="p-4 border-t border-border/50 flex flex-col gap-2">
                <a
                    href="#"
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-neutral hover:bg-tertiary hover:text-heading transition-colors no-underline ${isCollapsed ? 'justify-center' : ''
                        }`}
                >
                    <SettingsIcon size={20} />
                    {!isCollapsed && <span>Configuración</span>}
                </a>

                {/* Menú de Usuario */}
                <div className="relative">
                    <button
                        onClick={() => setShowUserMenu(!showUserMenu)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-neutral hover:bg-tertiary hover:text-heading transition-colors text-left cursor-pointer ${isCollapsed ? 'justify-center' : ''
                            }`}
                    >
                        <CircleUserRoundIcon size={22} className="text-neutral shrink-0" />
                        {!isCollapsed && (
                            <div className="flex flex-col truncate">
                                <span className="text-sm font-semibold text-heading truncate">{user?.nombre_completo || 'DOCENTE'}</span>
                                <span className="text-xs text-placeholder truncate">{user?.correo || 'docente@utalca.cl'}</span>
                            </div>
                        )}
                    </button>

                    {showUserMenu && (
                        <div className="absolute bottom-full left-0 mb-2 w-56 bg-white border border-border rounded-xl shadow-lg p-2 z-50 animate-in fade-in slide-in-from-bottom-2">
                            <div className="px-3 py-2 border-b border-border/50">
                                <p className="text-sm font-semibold text-heading truncate">{user?.nombre_completo || 'Docente'}</p>
                                <p className="text-xs text-placeholder truncate">{user?.correo}</p>
                                <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded">
                                    {user?.rol || 'ROL DESCONOCIDO'}
                                </span>
                            </div>
                            <button
                                onClick={handleSignOut}
                                className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg mt-1 font-medium transition-colors cursor-pointer"
                            >
                                Cerrar Sesión
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </aside>
    );
};
