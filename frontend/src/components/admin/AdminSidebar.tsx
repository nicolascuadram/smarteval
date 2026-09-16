import React from 'react';
import {
    UsersIcon,
    ChartColumnIcon,
} from '../icons/react/Icons';
import { Sidebar, type SidebarNavItem } from '../ui/Sidebar';
import type { Usuario } from '../../types/database.types';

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
            id: 'metricas',
            label: 'Métricas',
            href: '#',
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
            roleBadgeColor="text-red-700 bg-red-100"
            defaultUserName="Administrador"
            defaultUserEmail="admin@smarteval.cl"
        />
    );
};
