import React, { useState, useEffect } from 'react';
import { EvaluationService } from '../../../services/EvaluationService';
import { AuthService } from '../../../services/AuthService';
import { feedback } from '../../../utils/feedback';
import type { Evaluacion, Usuario, EstadoEvaluacion, TipoEvaluacion } from '../../../types/database.types';
import { CreateEvalModal } from './CreateEvalModal';
import { EditEvalModal } from './EditEvalModal';
import {
    SearchIcon,
    ListFilterIcon,
    PlusIcon,
    Link2Icon,
    FileTextIcon,
    CircleDotIcon,
    ClockIcon,
    CircleCheckIcon,
    FolderIcon,
    SettingsIcon,
} from '../../icons/react/Icons';

interface EvaluationsTableProps {
    courseId: string;
}

export const EvaluationsTable: React.FC<EvaluationsTableProps> = ({ courseId }) => {
    const [evaluations, setEvaluations] = useState<Evaluacion[]>([]);
    const [user, setUser] = useState<Usuario | null>(null);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [tipoFilter, setTipoFilter] = useState<string>('ALL');
    const [estadoFilter, setEstadoFilter] = useState<string>('ALL');
    const [showFilterMenu, setShowFilterMenu] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);

    // Modales
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [editingEval, setEditingEval] = useState<Evaluacion | null>(null);

    const loadData = async () => {
        try {
            setLoading(true);
            const [profile, list] = await Promise.all([
                AuthService.getUserProfile(),
                EvaluationService.getEvaluationsByCourse(courseId),
            ]);
            setUser(profile);
            setEvaluations(list);
        } catch (error) {
            console.error('Error cargando evaluaciones:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [courseId]);

    // Copiar enlace único
    const handleCopyLink = (e: React.MouseEvent, slug: string, id: string) => {
        e.stopPropagation();
        const url = `${window.location.origin}/e/${slug}`;
        navigator.clipboard.writeText(url);
        setCopiedId(id);
        feedback.success('¡Enlace copiado!', 'La URL del repositorio se copió al portapapeles.');
        setTimeout(() => setCopiedId(null), 2000);
    };

    // Renderizado de badge de estado idéntico al mockup
    const renderEstadoBadge = (estado: EstadoEvaluacion) => {
        switch (estado) {
            case 'ACTIVA':
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary text-white shadow-xs">
                        <CircleDotIcon size={13} className="text-white shrink-0" />
                        <span>Activa</span>
                    </span>
                );
            case 'PROGRAMADA':
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#D0E1FB] text-primary">
                        <ClockIcon size={13} className="text-primary shrink-0" />
                        <span>Programada</span>
                    </span>
                );
            case 'FINALIZADA':
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#E2E8F0] text-[#475569]">
                        <CircleCheckIcon size={13} className="text-[#475569] shrink-0" />
                        <span>Completada</span>
                    </span>
                );
            case 'PENDIENTE':
            default:
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-neutral/10 text-neutral">
                        <span>Pendiente</span>
                    </span>
                );
        }
    };

    // Mapeo amigable de tipos
    const formatTipo = (tipo: TipoEvaluacion) => {
        const map: Record<string, string> = {
            PRUEBA: 'Prueba',
            LABORATORIO: 'Laboratorio',
            TAREA: 'Tarea',
            PROYECTO: 'Proyecto',
            QUIZ: 'Quiz',
            OTRO: 'Otro',
        };
        return map[tipo] || tipo;
    };

    // Filtrar evaluaciones
    const filteredEvaluations = evaluations.filter((ev) => {
        const matchesSearch = ev.titulo.toLowerCase().includes(search.toLowerCase());
        const matchesTipo = tipoFilter === 'ALL' || ev.tipo === tipoFilter;
        const matchesEstado = estadoFilter === 'ALL' || ev.estado === estadoFilter;
        return matchesSearch && matchesTipo && matchesEstado;
    });

    const handleCreated = (newEval: Evaluacion) => {
        setEvaluations((prev) => [newEval, ...prev]);
    };

    const handleUpdated = (updated: Evaluacion) => {
        setEvaluations((prev) => prev.map((ev) => (ev.id === updated.id ? updated : ev)));
    };

    const handleDeleted = (deletedId: string) => {
        setEvaluations((prev) => prev.filter((ev) => ev.id !== deletedId));
    };

    return (
        <div className="flex flex-col gap-6">
            {/* Header de la sección */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">Evaluaciones</h1>
                    <p className="text-sm text-neutral mt-1">Gestiona las evaluaciones de tu curso.</p>
                </div>

                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="btn btn-primary flex items-center justify-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-xl shadow-xs"
                >
                    <PlusIcon size={18} />
                    <span>Crear Evaluación</span>
                </button>
            </div>

            {/* Barra de Búsqueda y Filtro */}
            <div className="flex justify-between items-center gap-3">
                <div className="relative flex-1 max-w-md">
                    <SearchIcon size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-placeholder pointer-events-none" />
                    <input
                        type="text"
                        placeholder="Buscar evaluaciones..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full bg-white border border-border rounded-xl pl-10 pr-4 py-2 text-sm text-heading placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-primary shadow-xs"
                    />
                </div>

                <div className="relative">
                    <button
                        onClick={() => setShowFilterMenu(!showFilterMenu)}
                        className={`btn-filter ${tipoFilter !== 'ALL' || estadoFilter !== 'ALL' ? 'text-primary' : 'text-heading'
                            }`}
                    >
                        <ListFilterIcon size={16} />
                        <span>Filtrar</span>
                    </button>

                    {showFilterMenu && (
                        <div className="absolute right-0 mt-2 w-56 bg-white border border-border rounded-xl shadow-lg p-3 z-30 animate-in fade-in duration-100 flex flex-col gap-2">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-placeholder px-2 mb-1">
                                    Estado
                                </p>
                                <div className="flex flex-col gap-0.5">
                                    {['ALL', 'ACTIVA', 'PROGRAMADA', 'FINALIZADA'].map((st) => (
                                        <button
                                            key={st}
                                            onClick={() => {
                                                setEstadoFilter(st);
                                                setShowFilterMenu(false);
                                            }}
                                            className={`w-full text-left px-2 py-1 text-xs rounded-lg font-medium cursor-pointer ${estadoFilter === st ? 'bg-primary/10 text-primary font-bold' : 'text-neutral hover:bg-tertiary'
                                                }`}
                                        >
                                            {st === 'ALL' ? 'Todos los estados' : st}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Tabla de Evaluaciones */}
            <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-[#F8FAFC] border-b border-border text-[11px] font-bold text-neutral uppercase tracking-wider">
                                <th className="px-6 py-3.5">Título de la Evaluación</th>
                                <th className="px-6 py-3.5">Tipo</th>
                                <th className="px-6 py-3.5">Creador</th>
                                <th className="px-6 py-3.5">URL</th>
                                <th className="px-6 py-3.5">Estado</th>
                                <th className="px-6 py-3.5 text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60 text-sm">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-12 text-center text-neutral animate-pulse">
                                        Cargando evaluaciones...
                                    </td>
                                </tr>
                            ) : filteredEvaluations.length > 0 ? (
                                filteredEvaluations.map((ev) => {
                                    const creatorName = ev.gestor?.nombre_completo || 'Docente';
                                    const isCopied = copiedId === ev.id;

                                    return (
                                        <tr
                                            key={ev.id}
                                            onClick={() => (window.location.href = `/docente/curso/${courseId}/evaluacion/${ev.id}`)}
                                            className="hover:bg-tertiary/40 cursor-pointer transition-colors group"
                                        >
                                            {/* Título con Icono */}
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-secondary/50 text-primary rounded-xl shrink-0">
                                                        <FileTextIcon size={18} />
                                                    </div>
                                                    <span className="font-bold text-heading group-hover:text-primary transition-colors">
                                                        {ev.titulo}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Tipo */}
                                            <td className="px-6 py-4 text-neutral font-medium">
                                                {formatTipo(ev.tipo)}
                                            </td>

                                            {/* Creador */}
                                            <td className="px-6 py-4 text-neutral font-medium">
                                                {creatorName}
                                            </td>

                                            {/* Botón Copiar Link */}
                                            <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                                                <button
                                                    onClick={(e) => handleCopyLink(e, ev.slug_url, ev.id)}
                                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${isCopied
                                                        ? 'bg-green-100 text-green-700 font-bold'
                                                        : 'text-primary hover:bg-primary/10'
                                                        }`}
                                                >
                                                    <Link2Icon size={14} />
                                                    <span>{isCopied ? '¡Copiado!' : 'Copiar Link'}</span>
                                                </button>
                                            </td>

                                            {/* Estado */}
                                            <td className="px-6 py-4">
                                                {renderEstadoBadge(ev.estado)}
                                            </td>

                                            {/* Acciones */}
                                            <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                                                <div className="flex items-center justify-end">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setEditingEval(ev);
                                                        }}
                                                        className="w-8 h-8 rounded-lg bg-neutral hover:bg-neutral/80 text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                                                        title="Configurar evaluación"
                                                    >
                                                        <SettingsIcon size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={6} className="px-6 py-12 text-center">
                                        <div className="flex flex-col items-center justify-center text-neutral">
                                            <FolderIcon size={32} className="text-placeholder mb-2" />
                                            <p className="font-semibold text-heading text-sm">No hay evaluaciones disponibles</p>
                                            <p className="text-xs text-placeholder mt-0.5">
                                                {search || tipoFilter !== 'ALL' || estadoFilter !== 'ALL'
                                                    ? 'No coinciden evaluaciones con los filtros actuales.'
                                                    : 'Crea tu primera evaluación haciendo clic en "+ Crear Evaluación".'}
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Footer de la Tabla */}
                <div className="px-6 py-3.5 bg-white border-t border-border flex items-center justify-between text-xs text-neutral">
                    <span>
                        Mostrando {filteredEvaluations.length} de {evaluations.length} evaluaciones
                    </span>
                    <div className="flex items-center gap-2">
                        <button className="p-1 rounded text-placeholder hover:text-heading disabled:opacity-40" disabled>
                            &lt;
                        </button>
                        <button className="p-1 rounded text-placeholder hover:text-heading disabled:opacity-40" disabled>
                            &gt;
                        </button>
                    </div>
                </div>
            </div>

            {/* Modales */}
            <CreateEvalModal
                courseId={courseId}
                userId={user?.id || ''}
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onCreated={handleCreated}
            />

            <EditEvalModal
                evaluation={editingEval}
                isOpen={!!editingEval}
                onClose={() => setEditingEval(null)}
                onUpdated={handleUpdated}
                onDeleted={handleDeleted}
            />
        </div>
    );
};
