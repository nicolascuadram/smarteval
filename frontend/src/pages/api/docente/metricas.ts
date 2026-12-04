import type { APIRoute } from 'astro';
import { getAdminClient } from '../../../utils/supabase';
import { getAuthenticatedUser } from '../../../utils/serverAuth';

export interface DocenteKPIs {
    totalCursos: number;
    totalEvaluaciones: number;
    totalMateriales: number;
    totalAccesos: number;
    totalEstudiantesEnrolados: number;
}

export interface OrigenDocumentosStats {
    ia: number;
    plantilla: number;
    subido: number;
    manuales: number;
    porcentajeIA: number;
    porcentajePlantilla: number;
    porcentajeSubido: number;
    porcentajeManuales: number;
}

export interface VisibilidadStats {
    visibles: number;
    ocultos: number;
    programados: number;
}

export interface AccesosStats {
    total: number;
    qrScan: number;
    directLink: number;
    estudiantesIdentificados: number;
    estudiantesAnonimos: number;
}

export interface EvaluacionRankingItem {
    id: string;
    titulo: string;
    cursoNombre: string;
    tipo: string;
    totalAccesos: number;
    qrAccesos: number;
}

export interface DocenteMetricsDTO {
    kpis: DocenteKPIs;
    origenes: OrigenDocumentosStats;
    visibilidad: VisibilidadStats;
    accesos: AccesosStats;
    rankingEvaluaciones: EvaluacionRankingItem[];
    cursosDisponibles: { id: string; nombre: string; codigo: string }[];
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

    // 2. Validar perfil y rol (Docente o Administrador)
    const { data: callerProfile, error: profileErr } = await adminClient
        .from('tabla_usuario')
        .select('id, rol')
        .eq('id', callerUser.id)
        .single();

    if (profileErr || !callerProfile || (callerProfile.rol !== 'DOCENTE' && callerProfile.rol !== 'ADMIN')) {
        return new Response(
            JSON.stringify({ error: 'Acceso denegado. Se requiere rol de Docente o Administrador.' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
    }

    try {
        // 3. Resolver cursos accesibles por el docente (titular o colaborador)
        const [titularRes, gestorRes] = await Promise.all([
            adminClient
                .from('tabla_curso')
                .select('id, nombre, codigo')
                .eq('ref_docente', callerUser.id),
            adminClient
                .from('tabla_gestor_curso')
                .select('ref_curso, curso:tabla_curso(id, nombre, codigo)')
                .eq('ref_usuario', callerUser.id),
        ]);

        const cursosMap = new Map<string, { id: string; nombre: string; codigo: string }>();

        (titularRes.data || []).forEach((c: any) => {
            cursosMap.set(c.id, { id: c.id, nombre: c.nombre, codigo: c.codigo });
        });

        (gestorRes.data || []).forEach((g: any) => {
            if (g.curso && !cursosMap.has(g.curso.id)) {
                cursosMap.set(g.curso.id, { id: g.curso.id, nombre: g.curso.nombre, codigo: g.curso.codigo });
            }
        });

        const cursosDisponibles = Array.from(cursosMap.values());

        // Filtrado por curso específico si fue solicitado
        const paramCursoId = url.searchParams.get('cursoId');
        let targetCourseIds: string[] = [];

        if (paramCursoId && paramCursoId !== 'todos') {
            if (cursosMap.has(paramCursoId)) {
                targetCourseIds = [paramCursoId];
            } else {
                return new Response(
                    JSON.stringify({ error: 'No tienes permisos para ver las métricas del curso solicitado.' }),
                    { status: 403, headers: { 'Content-Type': 'application/json' } }
                );
            }
        } else {
            targetCourseIds = Array.from(cursosMap.keys());
        }

        // Si el docente no tiene ningún curso activo asignado
        if (targetCourseIds.length === 0) {
            const emptyDTO: DocenteMetricsDTO = {
                kpis: {
                    totalCursos: 0,
                    totalEvaluaciones: 0,
                    totalMateriales: 0,
                    totalAccesos: 0,
                    totalEstudiantesEnrolados: 0,
                },
                origenes: {
                    ia: 0,
                    plantilla: 0,
                    subido: 0,
                    manuales: 0,
                    porcentajeIA: 0,
                    porcentajePlantilla: 0,
                    porcentajeSubido: 0,
                    porcentajeManuales: 0,
                },
                visibilidad: {
                    visibles: 0,
                    ocultos: 0,
                    programados: 0,
                },
                accesos: {
                    total: 0,
                    qrScan: 0,
                    directLink: 0,
                    estudiantesIdentificados: 0,
                    estudiantesAnonimos: 0,
                },
                rankingEvaluaciones: [],
                cursosDisponibles: [],
            };

            return new Response(JSON.stringify(emptyDTO), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        // 4. Consultar evaluaciones de los cursos objetivo
        const { data: evaluacionesData } = await adminClient
            .from('tabla_evaluacion')
            .select('id, titulo, tipo, ref_curso, estado')
            .in('ref_curso', targetCourseIds);

        const evaluaciones = evaluacionesData || [];
        const evalIds = evaluaciones.map((e) => e.id);

        // 5. Consultar materiales de dichas evaluaciones
        let materiales: any[] = [];
        if (evalIds.length > 0) {
            const { data: archivosData } = await adminClient
                .from('tabla_archivo')
                .select('id, origen, estado_visibilidad, tipo_documento, ref_evaluacion')
                .in('ref_evaluacion', evalIds);
            materiales = archivosData || [];
        }

        // Cómputo de orígenes de documentos
        const iaCount = materiales.filter((m) => m.origen === 'IA').length;
        const plantillaCount = materiales.filter((m) => m.origen === 'PLANTILLA').length;
        const subidoCount = materiales.filter((m) => m.origen === 'SUBIDO').length;
        const manualesCount = materiales.filter((m) => m.origen === 'MANUAL').length;
        const totalMateriales = materiales.length;

        const origenes: OrigenDocumentosStats = {
            ia: iaCount,
            plantilla: plantillaCount,
            subido: subidoCount,
            manuales: manualesCount,
            porcentajeIA: totalMateriales > 0 ? Math.round((iaCount / totalMateriales) * 100) : 0,
            porcentajePlantilla: totalMateriales > 0 ? Math.round((plantillaCount / totalMateriales) * 100) : 0,
            porcentajeSubido: totalMateriales > 0 ? Math.round((subidoCount / totalMateriales) * 100) : 0,
            porcentajeManuales: totalMateriales > 0 ? Math.round((manualesCount / totalMateriales) * 100) : 0,
        };

        // Cómputo de visibilidad de materiales
        const visibilidad: VisibilidadStats = {
            visibles: materiales.filter((m) => m.estado_visibilidad === 'VISIBLE').length,
            ocultos: materiales.filter((m) => m.estado_visibilidad === 'OCULTO').length,
            programados: materiales.filter((m) => m.estado_visibilidad === 'PROGRAMADO').length,
        };

        // 6. Consultar registros de acceso a las evaluaciones
        let accesosRaw: any[] = [];
        if (evalIds.length > 0) {
            const { data: accesosData } = await adminClient
                .from('tabla_acceso')
                .select('id, ref_evaluacion, ref_usuario, tipo_acceso, created_at')
                .in('ref_evaluacion', evalIds);
            accesosRaw = accesosData || [];
        }

        const totalAccesos = accesosRaw.length;
        const qrScanCount = accesosRaw.filter((a) => a.tipo_acceso === 'QR_SCAN').length;
        const directLinkCount = accesosRaw.filter((a) => a.tipo_acceso === 'DIRECT_LINK').length;
        const identCount = accesosRaw.filter((a) => a.ref_usuario !== null).length;
        const anonCount = accesosRaw.filter((a) => a.ref_usuario === null).length;

        const accesos: AccesosStats = {
            total: totalAccesos,
            qrScan: qrScanCount,
            directLink: directLinkCount,
            estudiantesIdentificados: identCount,
            estudiantesAnonimos: anonCount,
        };

        // 7. Ranking de evaluaciones por visitas/escaneos
        const accessCountByEval = new Map<string, { total: number; qr: number }>();
        for (const a of accesosRaw) {
            const cur = accessCountByEval.get(a.ref_evaluacion) || { total: 0, qr: 0 };
            cur.total++;
            if (a.tipo_acceso === 'QR_SCAN') cur.qr++;
            accessCountByEval.set(a.ref_evaluacion, cur);
        }

        const rankingEvaluaciones: EvaluacionRankingItem[] = evaluaciones
            .map((ev) => {
                const stats = accessCountByEval.get(ev.id) || { total: 0, qr: 0 };
                const c = cursosMap.get(ev.ref_curso);
                return {
                    id: ev.id,
                    titulo: ev.titulo,
                    cursoNombre: c ? (c.codigo ? `${c.codigo} - ${c.nombre}` : c.nombre) : 'Curso',
                    tipo: ev.tipo,
                    totalAccesos: stats.total,
                    qrAccesos: stats.qr,
                };
            })
            .sort((a, b) => b.totalAccesos - a.totalAccesos)
            .slice(0, 5);

        // 8. Consultar estudiantes autorizados (listas blancas)
        const { data: controlAccesoData } = await adminClient
            .from('tabla_control_acceso')
            .select('correo_autorizado')
            .in('ref_curso', targetCourseIds);

        const estudiantesSet = new Set(
            (controlAccesoData || []).map((r) => r.correo_autorizado.trim().toLowerCase())
        );

        const kpis: DocenteKPIs = {
            totalCursos: targetCourseIds.length,
            totalEvaluaciones: evaluaciones.length,
            totalMateriales: totalMateriales,
            totalAccesos: totalAccesos,
            totalEstudiantesEnrolados: estudiantesSet.size,
        };

        const responseData: DocenteMetricsDTO = {
            kpis,
            origenes,
            visibilidad,
            accesos,
            rankingEvaluaciones,
            cursosDisponibles,
        };

        return new Response(JSON.stringify(responseData), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (err: any) {
        console.error('[API Docente Métricas] Error inesperado:', err);
        return new Response(
            JSON.stringify({ error: err.message || 'Error interno al computar métricas docentes.' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
};
