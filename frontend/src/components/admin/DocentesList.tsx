import React, { useState, useEffect } from 'react';
import { AdminService, type DocenteWithStats } from '@services/AdminService';
import { usePagination } from '@core/hooks/usePagination';
import { feedback } from '@core/utils/feedback';
import { formatFecha } from '@core/utils/formatters';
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
            const actionText = deletingDocente.registrado ? 'Cuenta de docente eliminada' : 'Autorización revocada';
            feedback.success(actionText, `Se ha procesado exitosamente la solicitud para "${deletingDocente.correo}".`);
            setDocentes((prev) => prev.filter((d) => d.id !== deletingDocente.id));
            setDeletingDocente(null);
        } catch (error: any) {
            feedback.error('Error al procesar la solicitud', error.message || 'Error al eliminar docente o revocar autorización.');
        } finally {
            setDeleteLoading(false);
        }
    };

    const filteredDocentes = docentes.filter((d) =>
        (d.nombre_completo || '').toLowerCase().includes(search.toLowerCase()) ||
        (d.correo || '').toLowerCase().includes(search.toLowerCase())
    );

    const pagination = usePagination(filteredDocentes, 10, [search]);

    return (
        <div className="flex flex-col gap-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">Docentes</h1>
                    <p className="text-sm text-neutral mt-1">Gestiona las autorizaciones y cuentas de docentes en la plataforma.</p>
                </div>

                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="btn btn-primary flex items-center justify-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-xl shadow-xs"
                >
                    <PlusIcon size={18} />
                    <span>Autorizar Docente</span>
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
                        <TableHead>Estado</TableHead>
                        <TableHead>Fecha</TableHead>
                        <TableHead>Cursos Asignados</TableHead>
                        <TableHead align="right">Acciones</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading ? (
                        <TableLoadingRow colSpan={6} text="Cargando docentes autorizados..." />
                    ) : pagination.paginatedItems.length > 0 ? (
                        pagination.paginatedItems.map((doc) => (
                            <TableRow key={doc.id}>
                                {/* Docente */}
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                                            doc.registrado
                                                ? 'bg-primary/10 text-primary'
                                                : 'bg-warning-bg text-warning border border-warning-border'
                                        }`}>
                                            {(doc.nombre_completo || doc.correo).charAt(0).toUpperCase()}
                                        </div>
                                        <span className="font-bold text-heading">
                                            {doc.nombre_completo || doc.correo.split('@')[0]}
                                        </span>
                                    </div>
                                </TableCell>

                                {/* Correo */}
                                <TableCell className="text-neutral font-medium">
                                    {doc.correo}
                                </TableCell>

                                {/* Estado */}
                                <TableCell>
                                    {doc.registrado ? (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-success-bg text-success border border-success-border">
                                            Registrado
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-warning-bg text-warning border border-warning-border">
                                            Pendiente de registro
                                        </span>
                                    )}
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
                                            title={doc.registrado ? 'Eliminar cuenta docente' : 'Revocar autorización'}
                                        >
                                            <Trash2Icon size={16} />
                                        </button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))
                    ) : (
                        <TableEmptyState
                            colSpan={6}
                            icon={<UsersIcon size={32} className="text-placeholder mb-2" />}
                            title="No se encontraron docentes"
                            description={
                                search ? (
                                    'No hay docentes que coincidan con la búsqueda.'
                                ) : (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => setIsCreateOpen(true)}
                                            className="text-primary font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-1 rounded cursor-pointer"
                                        >
                                            Autoriza al primer docente
                                        </button>{' '}
                                        haciendo clic en "+ Autorizar Docente".
                                    </>
                                )
                            }
                        />
                    )}
                </TableBody>
                <TableFooter
                    currentPage={pagination.currentPage}
                    totalPages={pagination.totalPages}
                    startIndex={pagination.startIndex}
                    endIndex={pagination.endIndex}
                    totalItems={pagination.totalItems}
                    hasPrevPage={pagination.hasPrevPage}
                    hasNextPage={pagination.hasNextPage}
                    onPrevPage={pagination.prevPage}
                    onNextPage={pagination.nextPage}
                    label="docentes"
                />
            </Table>

            {/* Modal de Creación / Autorización */}
            <CreateDocenteModal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onCreated={loadData}
            />

            {/* Modal de Confirmación de Borrado / Revocación */}
            <ConfirmDialog
                isOpen={!!deletingDocente}
                title={deletingDocente?.registrado ? '¿Eliminar Docente?' : '¿Revocar Autorización?'}
                message={
                    deletingDocente
                        ? deletingDocente.registrado
                            ? `¿Estás seguro de que deseas eliminar la cuenta de "${deletingDocente.nombre_completo || deletingDocente.correo}" (${deletingDocente.correo})? Sus credenciales y perfil serán eliminados permanentemente.`
                            : `¿Estás seguro de que deseas revocar la autorización para "${deletingDocente.correo}"? El docente ya no podrá autorregistrarse en la plataforma.`
                        : ''
                }
                confirmText={deletingDocente?.registrado ? 'Sí, eliminar cuenta' : 'Sí, revocar'}
                cancelText="Cancelar"
                isDanger
                isLoading={deleteLoading}
                onConfirm={handleDelete}
                onCancel={() => setDeletingDocente(null)}
            />
        </div>
    );
};
