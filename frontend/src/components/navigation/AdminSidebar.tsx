import React from 'react';
import {
    UsersIcon,
    ChartColumnIcon,
    SparklesIcon,
} from '@components/icons/react/Icons';
import { Sidebar, type SidebarNavItem } from '@components/ui/Sidebar';
import type { Usuario } from '@core/types/database.types';

export interface AdminSidebarProps {
    activeTab?: string;
    initialUser?: Usuario | null;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
    activeTab = 'docentes',
    initialUser = null,
}) => {
    const navItems: SidebarNavItem[] = [
        {
            id: 'docentes',
            label: 'Docentes',
            href: '/admin/docentes',
            icon: UsersIcon,
        },
        {
            id: 'configuracion-ia',
            label: 'Configuración IA',
            href: '/admin/configuracion-ia',
            icon: SparklesIcon,
        },
        {
            id: 'metricas',
            label: 'Métricas',
            href: '/admin/metricas',
            icon: ChartColumnIcon,
        },
    ];

    return (
        <Sidebar
            brandHref="/admin/docentes"
            navItems={navItems}
            activeTab={activeTab}
            initialUser={initialUser}
            roleBadgeText="ADMINISTRADOR"
            roleBadgeColor="text-error bg-error-bg border border-error-border"
            defaultUserName="Administrador"
            defaultUserEmail="admin@smarteval.cl"
            showNotifications={false}
        />
    );
};
