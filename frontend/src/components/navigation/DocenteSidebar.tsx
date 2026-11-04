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
import { useAuth } from '@core/hooks/useAuth';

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
    const { user: authUser } = useAuth();
    const user = authUser || initialUser;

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
                    href: `/docente/curso/${courseId}/evaluacion/${evalId}/archivos`,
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
                    href: `/docente/curso/${courseId}`,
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
                href: '/docente',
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

    const isAyudante = user?.rol === 'ESTUDIANTE';
    const roleBadgeText = isAyudante ? 'Ayudante' : 'Docente';
    const roleBadgeColor = isAyudante
        ? 'text-primary bg-tertiary border border-secondary'
        : 'text-primary bg-primary/10';
    const brandHref = isAyudante ? '/estudiante' : '/docente';
    const defaultUserName = isAyudante ? 'Ayudante' : 'Docente';
    const defaultUserEmail = isAyudante ? 'ayudante@utalca.cl' : 'docente@utalca.cl';

    return (
        <Sidebar
            brandHref={brandHref}
            navItems={getNavItems()}
            activeTab={activeTab}
            initialUser={user}
            roleBadgeText={roleBadgeText}
            roleBadgeColor={roleBadgeColor}
            userDisplayNamePrefix=""
            defaultUserName={defaultUserName}
            defaultUserEmail={defaultUserEmail}
        />
    );
};
