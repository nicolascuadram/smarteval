import React from 'react';
import {
    HouseIcon,
    LayoutGridIcon,
    ChartColumnIcon,
    FolderIcon,
    UsersIcon,
    LibraryBigIcon,
    FileSlidersIcon,
} from '../icons/react/Icons';
import { Sidebar, type SidebarNavItem } from '../ui/Sidebar';
import type { Usuario } from '../../types/database.types';

export type SidebarContext = 'global' | 'curso' | 'evaluacion';

export interface DocenteSidebarProps {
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
    initialUser = null,
}) => {
    // Construcción de items según el contexto
    const getNavItems = (): SidebarNavItem[] => {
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

    return (
        <Sidebar
            brandHref="/docente/cursos"
            navItems={getNavItems()}
            activeTab={activeTab}
            initialUser={initialUser}
            roleBadgeText="DOCENTE"
            roleBadgeColor="text-primary bg-primary/10"
            userDisplayNamePrefix="Prof. "
            defaultUserName="Prof. Docente"
            defaultUserEmail="docente@utalca.cl"
        />
    );
};
