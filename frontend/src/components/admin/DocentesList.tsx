import React, { useState, useEffect } from 'react';
import { AdminService, type DocenteWithStats } from '@services/AdminService';
import { feedback } from '@core/utils/feedback';
import { CreateDocenteModal } from './CreateDocenteModal';
import {
    PlusIcon,
    UsersIcon,
    Trash2Icon,
} from '@components/icons/react/Icons';
import {
    Table,
    TableHeader,
    TableHead,
    TableBody,
    TableRow,
    TableCell,
    TableLoadingRow,
    TableEmptyState,
    TableFooter,
    SearchInput,
    ConfirmDialog,
} from '@components/ui';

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
            <div className="max-w-md">
                <SearchInput
                    value={search}
                    onChange={setSearch}
                    placeholder="Buscar docente por nombre o correo..."
                />
            </div>

            {/* Tabla de Docentes */}
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Docente</TableHead>
                        <TableHead>Correo Institucional</TableHead>
                        <TableHead>Fecha Registro</TableHead>
                        <TableHead>Cursos Asignados</TableHead>
                        <TableHead align="right">Acciones</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading ? (
                        <TableLoadingRow colSpan={5} text="Cargando docentes registrados..." />
                    ) : filteredDocentes.length > 0 ? (
                        filteredDocentes.map((doc) => (
                            <TableRow key={doc.id}>
                                {/* Docente */}
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                                            {doc.nombre_completo.charAt(0).toUpperCase()}
                                        </div>
                                        <span className="font-bold text-heading">
                                            {doc.nombre_completo}
                                        </span>
                                    </div>
                                </TableCell>

                                {/* Correo */}
                                <TableCell className="text-neutral font-medium">
                                    {doc.correo}
                                </TableCell>

                                {/* Fecha */}
                                <TableCell className="text-neutral font-medium text-xs">
                                    {formatFecha(doc.created_at)}
                                </TableCell>

                                {/* Cursos */}
                                <TableCell>
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-secondary/50 text-primary">
                                        {doc.cursos_count || 0} cursos
                                    </span>
                                </TableCell>

                                {/* Acciones */}
                                <TableCell align="right">
                                    <div className="flex items-center justify-end gap-2">
                                        <button
                                            onClick={() => setDeletingDocente(doc)}
                                            className="w-8 h-8 rounded-lg bg-error hover:bg-error/80 text-white flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
                                            title="Eliminar docente"
                                        >
                                            <Trash2Icon size={16} />
                                        </button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))
                    ) : (
                        <TableEmptyState
                            colSpan={5}
                            icon={<UsersIcon size={32} className="text-placeholder mb-2" />}
                            title="No se encontraron docentes"
                            description={
                                search
                                    ? 'No hay docentes que coincidan con la búsqueda.'
                                    : 'Registra al primer docente haciendo clic en "+ Registrar Docente".'
                            }
                        />
                    )}
                </TableBody>
                <TableFooter>
                    <span>Mostrando {filteredDocentes.length} de {docentes.length} docentes</span>
                </TableFooter>
            </Table>

            {/* Modal de Creación */}
            <CreateDocenteModal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onCreated={loadData}
            />

            {/* Modal de Confirmación de Borrado */}
            <ConfirmDialog
                isOpen={!!deletingDocente}
                title="¿Eliminar Docente?"
                message={
                    deletingDocente
                        ? `¿Estás seguro de que deseas eliminar la cuenta de "${deletingDocente.nombre_completo}" (${deletingDocente.correo})?`
                        : ''
                }
                confirmText="Sí, eliminar"
                cancelText="Cancelar"
                isDanger
                isLoading={deleteLoading}
                onConfirm={handleDelete}
                onCancel={() => setDeletingDocente(null)}
            />
        </div>
    );
};
