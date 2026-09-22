import {
    HouseIcon,
    LayoutGridIcon,
    ChartColumnIcon,
    FolderIcon,
    UsersIcon,
    FileSlidersIcon,
    FileTextIcon,
    SparklesIcon,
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
                    href: `/docente/curso/${courseId}/evaluaciones`,
                    icon: HouseIcon,
                },
                {
                    id: 'archivos',
                    label: 'Archivos',
                    href: `/docente/curso/${courseId}/evaluacion/${evalId}`,
                    icon: FileSlidersIcon,
                },
                {
                    id: 'plantillas',
                    label: 'Plantillas',
                    href: `/docente/curso/${courseId}/evaluacion/${evalId}/plantillas`,
                    icon: FileTextIcon,
                },
                {
                    id: 'generar-ia',
                    label: 'Generar con IA',
                    href: `/docente/curso/${courseId}/evaluacion/${evalId}/generar-ia`,
                    icon: SparklesIcon,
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
            userDisplayNamePrefix=""
            defaultUserName="Docente"
            defaultUserEmail="docente@utalca.cl"
        />
    );
};
