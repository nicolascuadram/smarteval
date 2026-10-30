import {
    HouseIcon,
    LayoutGridIcon,
    ChartColumnIcon,
    FolderIcon,
    UsersIcon,
    GraduationCapIcon,
    FileSlidersIcon,
    FileTextIcon,
    SparklesIcon,
} from '@components/icons/react/Icons';
import { Sidebar, type SidebarNavItem } from '@components/ui/Sidebar';
import type { Usuario } from '@core/types/database.types';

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
                    id: 'estudiantes',
                    label: 'Estudiantes',
                    href: `/docente/curso/${courseId}/estudiantes`,
                    icon: GraduationCapIcon,
                },
                {
                    id: 'gestores',
                    label: 'Gestores',
                    href: `/docente/curso/${courseId}/gestores`,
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
                href: '/docente/metricas',
                icon: ChartColumnIcon,
            },
        ];
    };

    const isAyudante = initialUser?.rol === 'ESTUDIANTE';
    const roleBadgeText = isAyudante ? 'AYUDANTE' : 'DOCENTE';
    const roleBadgeColor = isAyudante
        ? 'text-indigo-700 bg-indigo-50 border border-indigo-200'
        : 'text-primary bg-primary/10';
    const brandHref = isAyudante ? '/estudiante' : '/docente/cursos';

    return (
        <Sidebar
            brandHref={brandHref}
            navItems={getNavItems()}
            activeTab={activeTab}
            initialUser={initialUser}
            roleBadgeText={roleBadgeText}
            roleBadgeColor={roleBadgeColor}
            userDisplayNamePrefix=""
            defaultUserName="Docente"
            defaultUserEmail="docente@utalca.cl"
        />
    );
};
