import type { APIRoute } from 'astro';
import { getAdminClient } from '../../../utils/supabase';
import { getAuthenticatedUser } from '../../../utils/serverAuth';

export interface AdminKPIs {
    totalUsuarios: number;
    totalEstudiantes: number;
    totalDocentesActivos: number;
    totalDocentesPendientes: number;
    totalAdministradores: number;
    totalCursos: number;
    totalEvaluaciones: number;
    totalMateriales: number;
    totalAccesosGlobales: number;
    totalFragmentosVectoriales: number;
}

export interface AdminOrigenStats {
    ia: number;
    plantilla: number;
    subido: number;
    manuales: number;
    porcentajeIA: number;
    porcentajePlantilla: number;
    porcentajeSubido: number;
    porcentajeManuales: number;
}

export interface AdminAccesosStats {
    total: number;
    qrScan: number;
    directLink: number;
    estudiantesIdentificados: number;
    estudiantesAnonimos: number;
}

export interface TopDocenteItem {
    id: string;
    nombreCompleto: string;
    correo: string;
    cursosCount: number;
    evaluacionesCount: number;
    materialesCount: number;
}

export interface AdminMetricsDTO {
    kpis: AdminKPIs;
    origenesGlobales: AdminOrigenStats;
    accesosGlobales: AdminAccesosStats;
    topDocentes: TopDocenteItem[];
}

export const GET: APIRoute = async ({ request, url }) => {
    // 1. Validar autenticación
    const callerUser = await getAuthenticatedUser(request, url);
    if (!callerUser) {
        return new Response(
            JSON.stringify({ error: 'No autorizado. Se requiere iniciar sesión.' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
    }

    const adminClient = getAdminClient();

    // 2. Validar que el rol sea ADMIN
    const { data: callerProfile, error: profileErr } = await adminClient
        .from('tabla_usuario')
        .select('rol')
        .eq('id', callerUser.id)
        .single();

    if (profileErr || callerProfile?.rol !== 'ADMIN') {
        return new Response(
            JSON.stringify({ error: 'Acceso denegado. Se requiere rol de Administrador.' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
    }

    try {
        // 3. Ejecutar consultas analíticas concurrentes con adminClient
        const [
            usuariosRes,
            autorizadosRes,
            cursosRes,
            evaluacionesRes,
            archivosRes,
            accesosRes,
            vectoresRes,
        ] = await Promise.all([
            adminClient.from('tabla_usuario').select('id, nombre_completo, correo, rol'),
            adminClient.from('tabla_docente_autorizado').select('id, correo'),
            adminClient.from('tabla_curso').select('id, ref_docente'),
            adminClient.from('tabla_evaluacion').select('id, ref_gestor'),
            adminClient.from('tabla_archivo').select('id, origen, ref_gestor'),
            adminClient.from('tabla_acceso').select('id, tipo_acceso, ref_usuario'),
            adminClient.from('tabla_vector').select('id', { count: 'exact', head: true }),
        ]);

        const usuarios = usuariosRes.data || [];
        const autorizados = autorizadosRes.data || [];
        const cursos = cursosRes.data || [];
        const evaluaciones = evaluacionesRes.data || [];
        const archivos = archivosRes.data || [];
        const accesos = accesosRes.data || [];
        const totalVectores = vectoresRes.count ?? 0;

        // Métricas de usuarios
        const totalEstudiantes = usuarios.filter((u) => u.rol === 'ESTUDIANTE').length;
        const docentesActivos = usuarios.filter((u) => u.rol === 'DOCENTE');
        const totalDocentesActivos = docentesActivos.length;
        const totalAdministradores = usuarios.filter((u) => u.rol === 'ADMIN').length;

        const correosDocentesRegistrados = new Set(
            docentesActivos.map((d) => d.correo.toLowerCase().trim())
        );
        const totalDocentesPendientes = autorizados.filter(
            (a) => !correosDocentesRegistrados.has(a.correo.toLowerCase().trim())
        ).length;

        // Métricas de materiales y orígenes globales
        const totalMateriales = archivos.length;
        const iaCount = archivos.filter((a) => a.origen === 'IA').length;
        const plantillaCount = archivos.filter((a) => a.origen === 'PLANTILLA').length;
        const subidoCount = archivos.filter((a) => a.origen === 'SUBIDO').length;
        const manualesCount = archivos.filter((a) => a.origen === 'MANUAL').length;

        const origenesGlobales: AdminOrigenStats = {
            ia: iaCount,
            plantilla: plantillaCount,
            subido: subidoCount,
            manuales: manualesCount,
            porcentajeIA: totalMateriales > 0 ? Math.round((iaCount / totalMateriales) * 100) : 0,
            porcentajePlantilla: totalMateriales > 0 ? Math.round((plantillaCount / totalMateriales) * 100) : 0,
            porcentajeSubido: totalMateriales > 0 ? Math.round((subidoCount / totalMateriales) * 100) : 0,
            porcentajeManuales: totalMateriales > 0 ? Math.round((manualesCount / totalMateriales) * 100) : 0,
        };

        // Métricas de accesos globales
        const totalAccesos = accesos.length;
        const qrCount = accesos.filter((a) => a.tipo_acceso === 'QR_SCAN').length;
        const directCount = accesos.filter((a) => a.tipo_acceso === 'DIRECT_LINK').length;
        const identCount = accesos.filter((a) => a.ref_usuario !== null).length;
        const anonCount = accesos.filter((a) => a.ref_usuario === null).length;

        const accesosGlobales: AdminAccesosStats = {
            total: totalAccesos,
            qrScan: qrCount,
            directLink: directCount,
            estudiantesIdentificados: identCount,
            estudiantesAnonimos: anonCount,
        };

        // Top docentes activos
        const cursosByDocente = new Map<string, number>();
        cursos.forEach((c) => {
            cursosByDocente.set(c.ref_docente, (cursosByDocente.get(c.ref_docente) || 0) + 1);
        });

        const evalsByDocente = new Map<string, number>();
        evaluaciones.forEach((e) => {
            evalsByDocente.set(e.ref_gestor, (evalsByDocente.get(e.ref_gestor) || 0) + 1);
        });

        const matsByDocente = new Map<string, number>();
        archivos.forEach((m) => {
            matsByDocente.set(m.ref_gestor, (matsByDocente.get(m.ref_gestor) || 0) + 1);
        });

        const topDocentes: TopDocenteItem[] = docentesActivos
            .map((d) => ({
                id: d.id,
                nombreCompleto: d.nombre_completo,
                correo: d.correo,
                cursosCount: cursosByDocente.get(d.id) || 0,
                evaluacionesCount: evalsByDocente.get(d.id) || 0,
                materialesCount: matsByDocente.get(d.id) || 0,
            }))
            .sort((a, b) => (b.evaluacionesCount + b.materialesCount) - (a.evaluacionesCount + a.materialesCount))
            .slice(0, 5);

        const kpis: AdminKPIs = {
            totalUsuarios: usuarios.length,
            totalEstudiantes,
            totalDocentesActivos,
            totalDocentesPendientes,
            totalAdministradores,
            totalCursos: cursos.length,
            totalEvaluaciones: evaluaciones.length,
            totalMateriales,
            totalAccesosGlobales: totalAccesos,
            totalFragmentosVectoriales: totalVectores,
        };

        const responseData: AdminMetricsDTO = {
            kpis,
            origenesGlobales,
            accesosGlobales,
            topDocentes,
        };

        return new Response(JSON.stringify(responseData), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (err: any) {
        console.error('[API Admin Métricas] Error inesperado:', err);
        return new Response(
            JSON.stringify({ error: err.message || 'Error interno al computar métricas institucionales.' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
