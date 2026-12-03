import React, { useState, useEffect } from 'react';
import { MetricsService, type DocenteMetricsDTO } from '@services/MetricsService';
import { feedback } from '@core/utils/feedback';
import {
    GraduationCapIcon,
    FileSlidersIcon,
    FileTextIcon,
    UsersIcon,
    ScanQrCodeIcon,
    SparklesIcon,
    BookOpenIcon,
    ClockIcon,
    EyeIcon,
    EyeOffIcon,
    CheckIcon,
    RotateCwIcon,
    ChevronDownIcon,
} from '@components/icons/react/Icons';

export const DocenteMetricsView: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [selectedCourseId, setSelectedCourseId] = useState<string>('todos');
    const [metrics, setMetrics] = useState<DocenteMetricsDTO | null>(null);

    const loadMetrics = async (courseId?: string) => {
        try {
            setLoading(true);
            const data = await MetricsService.getDocenteMetrics(courseId);
            setMetrics(data);
        } catch (err: any) {
            console.error('Error cargando métricas docentes:', err);
            feedback.error('Error al cargar métricas', err.message || 'No se pudieron obtener las estadísticas.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadMetrics(selectedCourseId);
    }, [selectedCourseId]);

    const handleCourseChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedCourseId(e.target.value);
    };

    return (
        <div className="flex flex-col gap-8 pb-12">
            {/* Encabezado y Filtro por Curso */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-6">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">
                        Métricas y Analítica Docente
                    </h1>
                    <p className="text-sm text-neutral mt-1">
                        Estadísticas de uso, autoría de materiales y participación de estudiantes en tus asignaturas.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <label htmlFor="curso-selector" className="text-xs font-bold text-neutral uppercase tracking-wider shrink-0">
                        Filtrar Curso:
                    </label>
                    <div className="relative">
                        <select
                            id="curso-selector"
                            value={selectedCourseId}
                            onChange={handleCourseChange}
                            disabled={loading}
                            className="bg-surface border border-border rounded-xl px-4 py-2 text-sm font-semibold text-heading appearance-none pr-9 focus:outline-none focus:ring-2 focus:ring-primary shadow-2xs cursor-pointer min-w-[200px]"
                        >
                            <option value="todos">Todos mis cursos</option>
                            {metrics?.cursosDisponibles?.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.codigo ? `${c.codigo} - ${c.nombre}` : c.nombre}
                                </option>
                            ))}
                        </select>
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-neutral">
                            <ChevronDownIcon size={16} />
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => loadMetrics(selectedCourseId)}
                        disabled={loading}
                        className="btn btn-secondary btn-sm p-2 rounded-xl text-neutral hover:text-heading cursor-pointer focus-visible:outline-2 focus-visible:outline-primary min-w-[36px] min-h-[36px]"
                        title="Actualizar métricas"
                        aria-label="Actualizar métricas"
                    >
                        <RotateCwIcon size={16} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {loading && !metrics ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3 text-neutral">
                    <RotateCwIcon size={32} className="animate-spin text-primary" />
                    <p className="text-sm font-medium">Calculando indicadores analíticos...</p>
                </div>
            ) : metrics ? (
                <>
                    {/* Onboarding guiado cuando no hay cursos o evaluaciones */}
                    {(metrics.kpis.totalCursos === 0 || metrics.kpis.totalEvaluaciones === 0) && (
                        <div className="bg-surface border border-border rounded-2xl p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-start gap-4">
                                <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                    <BookOpenIcon size={22} />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-heading">
                                        {metrics.kpis.totalCursos === 0
                                            ? 'Comienza creando tu primer curso'
                                            : 'Crea tu primera evaluación'}
                                    </h2>
                                    <p className="text-sm text-neutral mt-1">
                                        {metrics.kpis.totalCursos === 0
                                            ? 'Aún no registras asignaturas activas. Configura un curso para publicar evaluaciones, materiales y códigos QR.'
                                            : 'Ya cuentas con cursos activos, pero aún no has creado evaluaciones para medir la participación estudiantil.'}
                                    </p>
                                </div>
                            </div>
                            <a
                                href="/docente"
                                className="btn btn-primary shrink-0 px-4 py-2.5 rounded-xl text-sm font-semibold text-center"
                            >
                                {metrics.kpis.totalCursos === 0 ? 'Crear mi primer curso' : 'Ir a Mis Cursos'}
                            </a>
                        </div>
                    )}

                    {/* Tarjetas Clave (KPIs) */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                        {/* Cursos */}
                        <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-neutral uppercase tracking-wider">Cursos</span>
                                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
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
                                <p className="text-micro text-neutral mt-0.5">Repositorios creados</p>
                            </div>
                        </div>

                        {/* Materiales */}
                        <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-neutral uppercase tracking-wider">Materiales</span>
                                <div className="w-8 h-8 rounded-lg bg-tertiary text-primary flex items-center justify-center">
                                    <FileTextIcon size={18} />
                                </div>
                            </div>
                            <div>
                                <span className="text-2xl sm:text-3xl font-extrabold text-heading tabular-nums">
                                    {metrics.kpis.totalMateriales}
                                </span>
                                <p className="text-micro text-neutral mt-0.5">Documentos e instrumentos</p>
                            </div>
                        </div>

                        {/* Estudiantes Enrolados */}
                        <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-neutral uppercase tracking-wider">Estudiantes</span>
                                <div className="w-8 h-8 rounded-lg bg-success-bg text-success flex items-center justify-center">
                                    <UsersIcon size={18} />
                                </div>
                            </div>
                            <div>
                                <span className="text-2xl sm:text-3xl font-extrabold text-heading tabular-nums">
                                    {metrics.kpis.totalEstudiantesEnrolados}
                                </span>
                                <p className="text-micro text-neutral mt-0.5">Alumnos autorizados</p>
                            </div>
                        </div>

                        {/* Accesos Totales */}
                        <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-3 col-span-2 sm:col-span-1">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-neutral uppercase tracking-wider">Interacciones</span>
                                <div className="w-8 h-8 rounded-lg bg-warning-bg text-warning flex items-center justify-center">
                                    <ScanQrCodeIcon size={18} />
                                </div>
                            </div>
                            <div>
                                <span className="text-2xl sm:text-3xl font-extrabold text-heading tabular-nums">
                                    {metrics.kpis.totalAccesos}
                                </span>
                                <p className="text-micro text-neutral mt-0.5">Visitas y escaneos</p>
                            </div>
                        </div>
                    </div>

                    {/* Fila 2: Metodología de Autoría (IA vs Plantillas vs Subidos) y Balance de Visibilidad */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Adopción de Métodos de Creación de Documentos */}
                        <div className="bg-surface border border-border rounded-2xl p-6 shadow-2xs flex flex-col justify-between gap-6">
                            <div>
                                <div className="flex items-center justify-between">
                                    <h2 className="text-base font-bold text-heading flex items-center gap-2">
                                        <SparklesIcon size={18} className="text-primary" />
                                        <span>Origen de Materiales Académicos</span>
                                    </h2>
                                    <span className="text-xs font-semibold text-neutral tabular-nums">
                                        {metrics.kpis.totalMateriales} docs totales
                                    </span>
                                </div>
                                <p className="text-xs text-neutral mt-1">
                                    Proporción de documentos generados mediante IA, plantillas editables o subidos directamente.
                                </p>
                            </div>

                            {/* Barra de progreso compuesta */}
                            <div className="flex flex-col gap-2">
                                <div className="w-full h-4 bg-tertiary/60 rounded-full overflow-hidden flex">
                                    <div
                                        style={{ width: `${metrics.origenes.porcentajeIA}%` }}
                                        className="bg-primary transition-all duration-500"
                                        title={`Generado con IA: ${metrics.origenes.ia} (${metrics.origenes.porcentajeIA}%)`}
                                    />
                                    <div
                                        style={{ width: `${metrics.origenes.porcentajePlantilla}%` }}
                                        className="bg-secondary transition-all duration-500"
                                        title={`Plantillas: ${metrics.origenes.plantilla} (${metrics.origenes.porcentajePlantilla}%)`}
                                    />
                                    <div
                                        style={{ width: `${metrics.origenes.porcentajeSubido}%` }}
                                        className="bg-neutral/40 transition-all duration-500"
                                        title={`Subidos: ${metrics.origenes.subido} (${metrics.origenes.porcentajeSubido}%)`}
                                    />
                                    <div
                                        style={{ width: `${metrics.origenes.porcentajeManuales}%` }}
                                        className="bg-success/70 transition-all duration-500"
                                        title={`Enlaces externos: ${metrics.origenes.manuales} (${metrics.origenes.porcentajeManuales}%)`}
                                    />
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                                    {/* IA */}
                                    <div className="p-3 bg-primary/5 border border-primary/20 rounded-xl flex flex-col gap-1">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                                            <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                                            <span>Generado con IA</span>
                                        </div>
                                        <div className="flex items-baseline gap-1.5 mt-1 tabular-nums">
                                            <span className="text-xl font-bold text-heading">{metrics.origenes.ia}</span>
                                            <span className="text-xs font-semibold text-neutral">({metrics.origenes.porcentajeIA}%)</span>
                                        </div>
                                    </div>

                                    {/* Plantillas */}
                                    <div className="p-3 bg-secondary/30 border border-secondary rounded-xl flex flex-col gap-1">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                                            <div className="w-2.5 h-2.5 rounded-full bg-secondary" />
                                            <span>Plantillas</span>
                                        </div>
                                        <div className="flex items-baseline gap-1.5 mt-1 tabular-nums">
                                            <span className="text-xl font-bold text-heading">{metrics.origenes.plantilla}</span>
                                            <span className="text-xs font-semibold text-neutral">({metrics.origenes.porcentajePlantilla}%)</span>
                                        </div>
                                    </div>

                                    {/* Subidos */}
                                    <div className="p-3 bg-tertiary border border-border rounded-xl flex flex-col gap-1">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral">
                                            <div className="w-2.5 h-2.5 rounded-full bg-neutral/40" />
                                            <span>Subidos (PDF)</span>
                                        </div>
                                        <div className="flex items-baseline gap-1.5 mt-1 tabular-nums">
                                            <span className="text-xl font-bold text-heading">{metrics.origenes.subido}</span>
                                            <span className="text-xs font-semibold text-neutral">({metrics.origenes.porcentajeSubido}%)</span>
                                        </div>
                                    </div>

                                    {/* Enlaces externos (MANUAL) */}
                                    <div className="p-3 bg-success-bg border border-success-border rounded-xl flex flex-col gap-1">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-success">
                                            <div className="w-2.5 h-2.5 rounded-full bg-success/70" />
                                            <span>Enlaces externos</span>
                                        </div>
                                        <div className="flex items-baseline gap-1.5 mt-1 tabular-nums">
                                            <span className="text-xl font-bold text-heading">{metrics.origenes.manuales}</span>
                                            <span className="text-xs font-semibold text-neutral">({metrics.origenes.porcentajeManuales}%)</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Estado de Visibilidad de Archivos */}
                        <div className="bg-surface border border-border rounded-2xl p-6 shadow-2xs flex flex-col justify-between gap-6">
                            <div>
                                <h2 className="text-base font-bold text-heading flex items-center gap-2">
                                    <EyeIcon size={18} className="text-success" />
                                    <span>Estado de Disponibilidad de Materiales</span>
                                </h2>
                                <p className="text-xs text-neutral mt-1">
                                    Control de privacidad y programación de apertura para estudiantes.
                                </p>
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                                {/* Visibles */}
                                <div className="p-4 bg-success-bg border border-success-border rounded-xl flex flex-col justify-between gap-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-success uppercase tracking-wide">Visibles</span>
                                        <CheckIcon size={16} className="text-success" />
                                    </div>
                                    <div>
                                        <span className="text-2xl font-extrabold text-heading tabular-nums">
                                            {metrics.visibilidad.visibles}
                                        </span>
                                        <p className="text-micro text-success mt-0.5">Accesibles hoy</p>
                                    </div>
                                </div>

                                {/* Ocultos */}
                                <div className="p-4 bg-warning-bg border border-warning-border rounded-xl flex flex-col justify-between gap-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-warning uppercase tracking-wide">Ocultos</span>
                                        <EyeOffIcon size={16} className="text-warning" />
                                    </div>
                                    <div>
                                        <span className="text-2xl font-extrabold text-heading tabular-nums">
                                            {metrics.visibilidad.ocultos}
                                        </span>
                                        <p className="text-micro text-warning mt-0.5">Privados / borrador</p>
                                    </div>
                                </div>

                                {/* Programados */}
                                <div className="p-4 bg-tertiary/70 border border-border rounded-xl flex flex-col justify-between gap-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-neutral uppercase tracking-wide">Programados</span>
                                        <ClockIcon size={16} className="text-neutral" />
                                    </div>
                                    <div>
                                        <span className="text-2xl font-extrabold text-heading tabular-nums">
                                            {metrics.visibilidad.programados}
                                        </span>
                                        <p className="text-micro text-neutral mt-0.5">Apertura futura</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-tertiary/40 rounded-xl p-3 text-xs text-neutral">
                                <p>
                                    <strong className="text-heading">Nota:</strong> Los archivos programados cambian automáticamente a <span className="text-success font-semibold">Visibles</span> cuando expira su fecha fijada, notificando a los alumnos suscritos.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Fila 3: Canales de Interacción Estudiantil y Ranking de Evaluaciones */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Canales de Acceso */}
                        <div className="bg-surface border border-border rounded-2xl p-6 shadow-2xs flex flex-col justify-between gap-5">
                            <div>
                                <h2 className="text-base font-bold text-heading flex items-center gap-2">
                                    <ScanQrCodeIcon size={18} className="text-primary" />
                                    <span>Canales de Entrada</span>
                                </h2>
                                <p className="text-xs text-neutral mt-1">
                                    Preferencia de los alumnos al acceder a las evaluaciones.
                                </p>
                            </div>

                            <div className="flex flex-col gap-3">
                                {/* QR vs Direct Link */}
                                <div className="p-3.5 bg-secondary/30 rounded-xl flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold">
                                            <ScanQrCodeIcon size={18} />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-heading">Escaneo de Código QR</p>
                                            <p className="text-micro text-neutral">En papel o pantalla</p>
                                        </div>
                                    </div>
                                    <span className="text-base font-extrabold text-heading tabular-nums">{metrics.accesos.qrScan}</span>
                                </div>

                                <div className="p-3.5 bg-secondary/30 rounded-xl flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-lg bg-tertiary text-primary flex items-center justify-center font-bold">
                                            <BookOpenIcon size={18} />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-heading">Enlace Directo / Portal</p>
                                            <p className="text-micro text-neutral">Ingreso desde el navegador</p>
                                        </div>
                                    </div>
                                    <span className="text-base font-extrabold text-heading tabular-nums">{metrics.accesos.directLink}</span>
                                </div>
                            </div>

                            <div className="border-t border-border/80 pt-4 flex justify-between text-xs text-neutral">
                                <span>Alumnos identificados: <strong className="text-heading font-semibold tabular-nums">{metrics.accesos.estudiantesIdentificados}</strong></span>
                                <span>Invitados/Anónimos: <strong className="text-heading font-semibold tabular-nums">{metrics.accesos.estudiantesAnonimos}</strong></span>
                            </div>
                        </div>

                        {/* Ranking de Evaluaciones con Mayor Interacción */}
                        <div className="lg:col-span-2 bg-surface border border-border rounded-2xl p-6 shadow-2xs flex flex-col justify-between gap-5">
                            <div>
                                <h2 className="text-base font-bold text-heading flex items-center gap-2">
                                    <GraduationCapIcon size={18} className="text-primary" />
                                    <span>Top Evaluaciones con Mayor Interacción</span>
                                </h2>
                                <p className="text-xs text-neutral mt-1">
                                    Instrumentos con mayor concurrencia y consultas por parte del estudiantado.
                                </p>
                            </div>

                            {metrics.rankingEvaluaciones.length > 0 ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-border/80 text-neutral font-semibold uppercase tracking-wider">
                                                <th className="py-2.5 px-3">Evaluación</th>
                                                <th className="py-2.5 px-3">Curso</th>
                                                <th className="py-2.5 px-3">Tipo</th>
                                                <th className="py-2.5 px-3 text-right">Escaneos QR</th>
                                                <th className="py-2.5 px-3 text-right">Total Visitas</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/60">
                                            {metrics.rankingEvaluaciones.map((ev, index) => (
                                                <tr key={ev.id} className="hover:bg-secondary/10 transition-colors">
                                                    <td className="py-3 px-3 font-bold text-heading flex items-center gap-2">
                                                        <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-badge flex items-center justify-center font-extrabold tabular-nums">
                                                            {index + 1}
                                                        </span>
                                                        <span className="truncate max-w-[180px]">{ev.titulo}</span>
                                                    </td>
                                                    <td className="py-3 px-3 text-neutral truncate max-w-[140px]">
                                                        {ev.cursoNombre}
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        <span className="inline-flex px-2 py-0.5 rounded-full text-badge font-semibold bg-tertiary text-heading">
                                                            {ev.tipo}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-3 text-right font-semibold text-neutral tabular-nums">
                                                        {ev.qrAccesos}
                                                    </td>
                                                    <td className="py-3 px-3 text-right font-extrabold text-heading tabular-nums">
                                                        {ev.totalAccesos}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="p-8 text-center text-neutral text-xs bg-secondary/10 rounded-xl border border-dashed border-border flex flex-col items-center gap-2">
                                    <FileSlidersIcon size={28} className="text-placeholder" />
                                    <span>No se registran visitas a evaluaciones en el período seleccionado.</span>
                                </div>
                            )}
                        </div>
                    </div>
                </>
            ) : null}
        </div>
    );
};
