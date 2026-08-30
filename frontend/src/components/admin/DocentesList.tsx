import React, { useState, useEffect } from 'react';
import { AdminService, type DocenteWithStats } from '../../services/AdminService';
import { feedback } from '../../utils/feedback';
import { CreateDocenteModal } from './CreateDocenteModal';
import {
    SearchIcon,
    PlusIcon,
    UsersIcon,
    Trash2Icon,
} from '../icons/react/Icons';

export const DocentesList: React.FC = () => {
    const [docentes, setDocentes] = useState<DocenteWithStats[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [deletingDocente, setDeletingDocente] = useState<DocenteWithStats | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const loadData = async () => {
        try {
            setLoading(true);
            const list = await AdminService.getDocentes();
            setDocentes(list);
        } catch (error) {
            console.error('Error cargando docentes:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleDelete = async () => {
        if (!deletingDocente) return;
        setDeleteLoading(true);
        try {
            await AdminService.deleteDocente(deletingDocente.id);
            feedback.success('Docente eliminado', `La cuenta de "${deletingDocente.nombre_completo}" ha sido eliminada.`);
            setDocentes((prev) => prev.filter((d) => d.id !== deletingDocente.id));
            setDeletingDocente(null);
        } catch (error: any) {
            feedback.error('Error al eliminar docente', error.message || 'Error al eliminar el docente.');
        } finally {
            setDeleteLoading(false);
        }
    };

    const filteredDocentes = docentes.filter((d) =>
        d.nombre_completo.toLowerCase().includes(search.toLowerCase()) ||
        d.correo.toLowerCase().includes(search.toLowerCase())
    );

    const formatFecha = (isoString: string) => {
        const d = new Date(isoString);
        return d.toLocaleDateString('es-CL', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        });
    };

    return (
        <div className="flex flex-col gap-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">Docentes</h1>
                    <p className="text-sm text-neutral mt-1">Gestiona las cuentas de docentes registradas en la plataforma.</p>
                </div>

                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="btn btn-primary flex items-center justify-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-xl shadow-xs"
                >
                    <PlusIcon size={18} />
                    <span>Registrar Docente</span>
                </button>
            </div>

            {/* Buscador */}
            <div className="relative flex-1 max-w-md">
                <SearchIcon size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-placeholder pointer-events-none" />
                <input
                    type="text"
                    placeholder="Buscar docente por nombre o correo..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full bg-white border border-border rounded-xl pl-10 pr-4 py-2 text-sm text-heading placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-primary shadow-xs"
                />
            </div>

            {/* Tabla de Docentes */}
            <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-[#F8FAFC] border-b border-border text-[11px] font-bold text-neutral uppercase tracking-wider">
                                <th className="px-6 py-3.5">Docente</th>
                                <th className="px-6 py-3.5">Correo Institucional</th>
                                <th className="px-6 py-3.5">Fecha Registro</th>
                                <th className="px-6 py-3.5">Cursos Asignados</th>
                                <th className="px-6 py-3.5 text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60 text-sm">
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-neutral animate-pulse">
                                        Cargando docentes registrados...
                                    </td>
                                </tr>
                            ) : filteredDocentes.length > 0 ? (
                                filteredDocentes.map((doc) => (
                                    <tr key={doc.id} className="hover:bg-tertiary/30 transition-colors group">
                                        {/* Docente */}
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                                                    {doc.nombre_completo.charAt(0).toUpperCase()}
                                                </div>
                                                <span className="font-bold text-heading">
                                                    {doc.nombre_completo}
                                                </span>
                                            </div>
                                        </td>

                                        {/* Correo */}
                                        <td className="px-6 py-4 text-neutral font-medium">
                                            {doc.correo}
                                        </td>

                                        {/* Fecha */}
                                        <td className="px-6 py-4 text-neutral font-medium text-xs">
                                            {formatFecha(doc.created_at)}
                                        </td>

                                        {/* Cursos */}
                                        <td className="px-6 py-4">
                                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-secondary/50 text-primary">
                                                {doc.cursos_count || 0} cursos
                                            </span>
                                        </td>

                                        {/* Acciones */}
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => setDeletingDocente(doc)}
                                                    className="w-8 h-8 rounded-lg bg-error hover:bg-error/80 text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                                                    title="Eliminar docente"
                                                >
                                                    <Trash2Icon size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center">
                                        <div className="flex flex-col items-center justify-center text-neutral">
                                            <UsersIcon size={32} className="text-placeholder mb-2" />
                                            <p className="font-semibold text-heading text-sm">No se encontraron docentes</p>
                                            <p className="text-xs text-placeholder mt-0.5">
                                                {search
                                                    ? 'No hay docentes que coincidan con la búsqueda.'
                                                    : 'Registra al primer docente haciendo clic en "+ Registrar Docente".'}
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Footer */}
                <div className="px-6 py-3.5 bg-white border-t border-border flex items-center justify-between text-xs text-neutral">
                    <span>Mostrando {filteredDocentes.length} de {docentes.length} docentes</span>
                </div>
            </div>

            {/* Modal de Creación */}
            <CreateDocenteModal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onCreated={loadData}
            />

            {/* Modal de Confirmación de Borrado */}
            {deletingDocente && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
                    <div className="bg-background rounded-2xl border border-border shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-150">
                        <div className="bg-white flex items-center justify-between px-6 py-4 border-b border-border">
                            <h3 className="text-lg font-bold text-heading">¿Eliminar Docente?</h3>
                        </div>
                        <div className="p-6 flex flex-col gap-4">
                            <p className="text-sm text-neutral">
                                ¿Estás seguro de que deseas eliminar la cuenta de <strong>"{deletingDocente.nombre_completo}"</strong> ({deletingDocente.correo})?
                            </p>
                            <div className="flex justify-end gap-2">
                                <button
                                    onClick={() => setDeletingDocente(null)}
                                    className="btn btn-secondary btn-sm"
                                    disabled={deleteLoading}
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handleDelete}
                                    className="btn btn-sm text-white bg-red-600 hover:bg-error"
                                    disabled={deleteLoading}
                                >
                                    {deleteLoading ? 'Eliminando...' : 'Sí, eliminar'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
