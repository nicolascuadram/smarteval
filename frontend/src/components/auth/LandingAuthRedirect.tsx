import React, { useEffect } from 'react';
import { useAuth } from '@core/hooks/useAuth';
import { getHomeRouteByRole } from '@core/utils/auth-helpers';

/**
 * Componente cliente (isla) que verifica el estado de autenticación en la landing page (/).
 * Si el usuario es un estudiante o posee una sesión activa, lo redirige de inmediato
 * a su vista de inicio correspondiente (/estudiante, /docente, /admin/docentes),
 * impidiendo el acceso a la landing mientras su sesión continúe abierta.
 */
export const LandingAuthRedirect: React.FC = () => {
    const { user, status, loading } = useAuth();

    useEffect(() => {
        if (loading) return;

        if (status === 'AUTHENTICATED' && user) {
            const destination = getHomeRouteByRole(user.rol);
            window.location.replace(destination);
        }
    }, [user, status, loading]);

    return null;
};

export default LandingAuthRedirect;
