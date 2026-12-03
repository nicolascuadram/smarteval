import React, { useState, useEffect } from 'react';
import { MetricsService, type AdminMetricsDTO } from '@services/MetricsService';
import { feedback } from '@core/utils/feedback';
import {
    UsersIcon,
    GraduationCapIcon,
    FileSlidersIcon,
    FileTextIcon,
    ScanQrCodeIcon,
    SparklesIcon,
    BookOpenIcon,
    RotateCwIcon,
} from '@components/icons/react/Icons';

export const AdminMetricsView: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [metrics, setMetrics] = useState<AdminMetricsDTO | null>(null);

    const loadMetrics = async () => {
        try {
            setLoading(true);
            const data = await MetricsService.getAdminMetrics();
            setMetrics(data);
        } catch (err: any) {
            console.error('Error cargando métricas de administración:', err);
            feedback.error('Error al cargar métricas', err.message || 'No se pudieron obtener las estadísticas globales.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadMetrics();
    }, []);

    return (
        <div className="flex flex-col gap-8 pb-12">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-6">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">
                        Métricas Institucionales y Gobernanza
                    </h1>
                    <p className="text-sm text-neutral mt-1">
                        Supervisión global de la comunidad de usuarios, actividad académica y adopción de IA en la plataforma.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={loadMetrics}
                    disabled={loading}
                    className="btn btn-secondary flex items-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-xl shadow-xs"
                >
                    <RotateCwIcon size={16} className={loading ? 'animate-spin' : ''} />
                    <span>Actualizar Datos</span>
                </button>
            </div>

            {loading && !metrics ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3 text-neutral">
                    <RotateCwIcon size={32} className="animate-spin text-primary" />
                    <p className="text-sm font-medium">Consolidando estadísticas institucionales...</p>
                </div>
            ) : metrics ? (
                <>
                    {/* Tarjetas Principales (KPIs Globales) */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                        {/* Total Usuarios */}
                        <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-neutral uppercase tracking-wider">Usuarios</span>
                                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                    <UsersIcon size={18} />
                                </div>
                            </div>
                            <div>
                                <span className="text-2xl sm:text-3xl font-extrabold text-heading tabular-nums">
                                    {metrics.kpis.totalUsuarios}
                                </span>
                                <p className="text-micro text-neutral mt-0.5">Cuentas globales</p>
                            </div>
                        </div>

                        {/* Cursos */}
                        <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-neutral uppercase tracking-wider">Cursos</span>
                                <div className="w-8 h-8 rounded-lg bg-tertiary text-primary flex items-center justify-center">
                                    <BookOpenIcon size={18} />
                                </div>
                            </div>
                            <div>
                                <span className="text-2xl sm:text-3xl font-extrabold text-heading tabular-nums">
                                    {metrics.kpis.totalCursos}
                                </span>
                                <p className="text-micro text-neutral mt-0.5">Asignaturas activas</p>
                            </div>
                        </div>

                        {/* Evaluaciones */}
                        <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-neutral uppercase tracking-wider">Evaluaciones</span>
                                <div className="w-8 h-8 rounded-lg bg-secondary/60 text-primary flex items-center justify-center">
                                    <FileSlidersIcon size={18} />
                                </div>
                            </div>
                            <div>
                                <span className="text-2xl sm:text-3xl font-extrabold text-heading tabular-nums">
                                    {metrics.kpis.totalEvaluaciones}
                                </span>
                                <p className="text-micro text-neutral mt-0.5">Instrumentos creados</p>
                            </div>
                        </div>

                        {/* Materiales */}
                        <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-neutral uppercase tracking-wider">Materiales</span>
                                <div className="w-8 h-8 rounded-lg bg-success-bg text-success flex items-center justify-center">
                                    <FileTextIcon size={18} />
                                </div>
                            </div>
                            <div>
                                <span className="text-2xl sm:text-3xl font-extrabold text-heading tabular-nums">
                                    {metrics.kpis.totalMateriales}
                                </span>
                                <p className="text-micro text-neutral mt-0.5">Archivos custodiados</p>
                            </div>
                        </div>

                        {/* Interacciones Globales */}
                        <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-neutral uppercase tracking-wider">Tráfico</span>
                                <div className="w-8 h-8 rounded-lg bg-warning-bg text-warning flex items-center justify-center">
                                    <ScanQrCodeIcon size={18} />
                                </div>
                            </div>
                            <div>
                                <span className="text-2xl sm:text-3xl font-extrabold text-heading tabular-nums">
                                    {metrics.kpis.totalAccesosGlobales}
                                </span>
                                <p className="text-micro text-neutral mt-0.5">Visitas y escaneos</p>
                            </div>
                        </div>

                        {/* Vectores RAG */}
                        <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-neutral uppercase tracking-wider">Vectores RAG</span>
                                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                    <SparklesIcon size={18} />
                                </div>
                            </div>
                            <div>
                                <span className="text-2xl sm:text-3xl font-extrabold text-heading tabular-nums">
                                    {metrics.kpis.totalFragmentosVectoriales}
                                </span>
                                <p className="text-micro text-neutral mt-0.5">Fragmentos indexados</p>
                            </div>
                        </div>
                    </div>

                    {/* Fila 2: Comunidad de Usuarios y Adopción Global de IA */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Desglose de Usuarios */}
                        <div className="bg-surface border border-border rounded-2xl p-6 shadow-2xs flex flex-col justify-between gap-6">
                            <div>
                                <h2 className="text-base font-bold text-heading flex items-center gap-2">
                                    <UsersIcon size={18} className="text-primary" />
                                    <span>Comunidad de Usuarios por Rol</span>
                                </h2>
                                <p className="text-xs text-neutral mt-1">
                                    Distribución de cuentas activas y pendientes de registro en SmartEval.
                                </p>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {/* Estudiantes */}
                                <div className="p-3.5 bg-secondary/30 rounded-xl flex flex-col gap-1">
                                    <span className="text-micro font-bold text-neutral uppercase">Estudiantes</span>
                                    <span className="text-2xl font-extrabold text-heading tabular-nums">{metrics.kpis.totalEstudiantes}</span>
                                    <span className="text-badge text-neutral">@alumnos.utalca.cl</span>
                                </div>

                                {/* Docentes Activos */}
                                <div className="p-3.5 bg-success-bg border border-success-border rounded-xl flex flex-col gap-1">
                                    <span className="text-micro font-bold text-success uppercase">Docentes</span>
                                    <span className="text-2xl font-extrabold text-heading tabular-nums">{metrics.kpis.totalDocentesActivos}</span>
                                    <span className="text-badge text-success">Registrados</span>
                                </div>

                                {/* Docentes Pendientes */}
                                <div className="p-3.5 bg-warning-bg border border-warning-border rounded-xl flex flex-col gap-1">
                                    <span className="text-micro font-bold text-warning uppercase">Autorizados</span>
                                    <span className="text-2xl font-extrabold text-heading tabular-nums">{metrics.kpis.totalDocentesPendientes}</span>
                                    <span className="text-badge text-warning">Pendientes registro</span>
                                </div>

                                {/* Administradores */}
                                <div className="p-3.5 bg-error-bg border border-error-border rounded-xl flex flex-col gap-1">
                                    <span className="text-micro font-bold text-error uppercase">Administrador</span>
                                    <span className="text-2xl font-extrabold text-heading tabular-nums">{metrics.kpis.totalAdministradores}</span>
                                    <span className="text-badge text-error">Gobernanza global</span>
                                </div>
                            </div>

                            <div className="bg-tertiary/40 rounded-xl p-3 text-xs text-neutral">
                                <strong className="text-heading font-semibold">Nota:</strong> Los docentes en estado <strong className="text-heading font-semibold">Autorizados</strong> figuran en la lista blanca y pueden completar su autorregistro en cualquier momento.
                            </div>
                        </div>

                        {/* Adopción Institucional de IA */}
                        <div className="bg-surface border border-border rounded-2xl p-6 shadow-2xs flex flex-col justify-between gap-6">
                            <div>
                                <h2 className="text-base font-bold text-heading flex items-center gap-2">
                                    <SparklesIcon size={18} className="text-primary" />
                                    <span>Adopción Institucional de Metodologías de Autoría</span>
                                </h2>
                                <p className="text-xs text-neutral mt-1">
                                    Generación de documentos mediante IA vs plantillas editables vs carga manual.
                                </p>
                            </div>

                            <div className="flex flex-col gap-2">
                                <div className="w-full h-4 bg-tertiary/60 rounded-full overflow-hidden flex">
                                    <div
                                        style={{ width: `${metrics.origenesGlobales.porcentajeIA}%` }}
                                        className="bg-primary transition-all duration-500"
                                        title={`IA: ${metrics.origenesGlobales.ia} (${metrics.origenesGlobales.porcentajeIA}%)`}
                                    />
                                    <div
                                        style={{ width: `${metrics.origenesGlobales.porcentajePlantilla}%` }}
                                        className="bg-secondary transition-all duration-500"
                                        title={`Plantillas: ${metrics.origenesGlobales.plantilla} (${metrics.origenesGlobales.porcentajePlantilla}%)`}
                                    />
                                    <div
                                        style={{ width: `${metrics.origenesGlobales.porcentajeSubido}%` }}
                                        className="bg-neutral/40 transition-all duration-500"
                                        title={`Subidos: ${metrics.origenesGlobales.subido} (${metrics.origenesGlobales.porcentajeSubido}%)`}
                                    />
                                    <div
                                        style={{ width: `${metrics.origenesGlobales.porcentajeManuales}%` }}
                                        className="bg-success/70 transition-all duration-500"
                                        title={`Enlaces externos: ${metrics.origenesGlobales.manuales} (${metrics.origenesGlobales.porcentajeManuales}%)`}
                                    />
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                                    <div className="p-3 bg-primary/5 border border-primary/20 rounded-xl">
                                        <p className="text-xs font-semibold text-primary">Generado con IA</p>
                                        <p className="text-xl font-bold text-heading mt-1 tabular-nums">
                                            {metrics.origenesGlobales.ia}{' '}
                                            <span className="text-xs font-medium text-neutral">({metrics.origenesGlobales.porcentajeIA}%)</span>
                                        </p>
                                    </div>
                                    <div className="p-3 bg-secondary/30 border border-secondary rounded-xl">
                                        <p className="text-xs font-semibold text-primary">Plantillas</p>
                                        <p className="text-xl font-bold text-heading mt-1 tabular-nums">
                                            {metrics.origenesGlobales.plantilla}{' '}
                                            <span className="text-xs font-medium text-neutral">({metrics.origenesGlobales.porcentajePlantilla}%)</span>
                                        </p>
                                    </div>
                                    <div className="p-3 bg-tertiary border border-border rounded-xl">
                                        <p className="text-xs font-semibold text-neutral">Subidos (PDF)</p>
                                        <p className="text-xl font-bold text-heading mt-1 tabular-nums">
                                            {metrics.origenesGlobales.subido}{' '}
                                            <span className="text-xs font-medium text-neutral">({metrics.origenesGlobales.porcentajeSubido}%)</span>
                                        </p>
                                    </div>
                                    <div className="p-3 bg-success-bg border border-success-border rounded-xl">
                                        <p className="text-xs font-semibold text-success">Enlaces externos</p>
                                        <p className="text-xl font-bold text-heading mt-1 tabular-nums">
                                            {metrics.origenesGlobales.manuales}{' '}
                                            <span className="text-xs font-medium text-neutral">({metrics.origenesGlobales.porcentajeManuales}%)</span>
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center justify-between text-xs text-neutral border-t border-border/80 pt-3">
                                <span>Canal QR Global: <strong className="text-heading font-semibold tabular-nums">{metrics.accesosGlobales.qrScan}</strong></span>
                                <span>Canal Directo: <strong className="text-heading font-semibold tabular-nums">{metrics.accesosGlobales.directLink}</strong></span>
                            </div>
                        </div>
                    </div>

                    {/* Fila 3: Nómina de Docentes Más Activos */}
                    <div className="bg-surface border border-border rounded-2xl p-6 shadow-2xs flex flex-col gap-5">
                        <div>
                            <h2 className="text-base font-bold text-heading flex items-center gap-2">
                                <GraduationCapIcon size={18} className="text-primary" />
                                <span>Docentes con Mayor Actividad Académica</span>
                            </h2>
                            <p className="text-xs text-neutral mt-1">
                                Profesores con mayor dinamismo en la creación de evaluaciones y generación de material.
                            </p>
                        </div>

                        {metrics.topDocentes.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-border/80 text-neutral font-semibold uppercase tracking-wider">
                                            <th className="py-2.5 px-3">Docente</th>
                                            <th className="py-2.5 px-3">Correo Institucional</th>
                                            <th className="py-2.5 px-3 text-right">Cursos</th>
                                            <th className="py-2.5 px-3 text-right">Evaluaciones</th>
                                            <th className="py-2.5 px-3 text-right">Materiales</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {metrics.topDocentes.map((doc, index) => (
                                            <tr key={doc.id} className="hover:bg-secondary/10 transition-colors">
                                                <td className="py-3 px-3 font-bold text-heading flex items-center gap-2">
                                                    <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-badge flex items-center justify-center font-extrabold tabular-nums">
                                                        {index + 1}
                                                    </span>
                                                    <span>{doc.nombreCompleto}</span>
                                                </td>
                                                <td className="py-3 px-3 text-neutral">
                                                    {doc.correo}
                                                </td>
                                                <td className="py-3 px-3 text-right font-semibold text-neutral tabular-nums">
                                                    {doc.cursosCount}
                                                </td>
                                                <td className="py-3 px-3 text-right font-semibold text-neutral tabular-nums">
                                                    {doc.evaluacionesCount}
                                                </td>
                                                <td className="py-3 px-3 text-right font-extrabold text-heading tabular-nums">
                                                    {doc.materialesCount}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="p-8 text-center text-neutral text-xs bg-secondary/10 rounded-xl border border-dashed border-border">
                                No se registran docentes activos con material generado en el sistema.
                            </div>
                        )}
                    </div>
                </>
            ) : null}
        </div>
    );
};
