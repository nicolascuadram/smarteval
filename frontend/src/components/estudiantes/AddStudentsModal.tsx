import React, { useState, useMemo, useRef } from 'react';
import { Modal } from '@components/ui/Modal';
import { StudentAccessService } from '@services/StudentAccessService';
import { feedback } from '@core/utils/feedback';
import {
    UserPlusIcon,
    MailIcon,
    InfoIcon,
    UploadCloudIcon,
    FileTextIcon,
    CheckIcon,
    XIcon,
} from '@components/icons/react/Icons';

interface AddStudentsModalProps {
    isOpen: boolean;
    onClose: () => void;
    courseId: string;
    onStudentsAdded: () => void;
}

type TabType = 'csv' | 'manual';

export const AddStudentsModal: React.FC<AddStudentsModalProps> = ({
    isOpen,
    onClose,
    courseId,
    onStudentsAdded,
}) => {
    const [activeTab, setActiveTab] = useState<TabType>('csv');
    const [rawInput, setRawInput] = useState('');
    const [csvEmails, setCsvEmails] = useState<string[]>([]);
    const [selectedFile, setSelectedFile] = useState<{ name: string; size: number } | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [fileProcessedWithoutMatches, setFileProcessedWithoutMatches] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    // Parsear correos en tiempo real para la pestaña manual
    const parsedManualEmails = useMemo(() => {
        if (!rawInput.trim()) return [];
        const tokens = rawInput
            .split(/[\r\n,;\s]+/)
            .map((t) => t.trim().toLowerCase())
            .filter((t) => t.length > 0);

        return Array.from(new Set(tokens));
    }, [rawInput]);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const validManualEmails = useMemo(() => {
        return parsedManualEmails.filter((email) => emailRegex.test(email));
    }, [parsedManualEmails]);

    const invalidManualEmails = useMemo(() => {
        return parsedManualEmails.filter((email) => !emailRegex.test(email));
    }, [parsedManualEmails]);

    // Correos a procesar según la pestaña activa
    const activeEmailsToEnroll = activeTab === 'csv' ? csvEmails : validManualEmails;

    const handleClose = () => {
        if (loading) return;
        setRawInput('');
        setCsvEmails([]);
        setSelectedFile(null);
        setFileProcessedWithoutMatches(false);
        setErrorMessage(null);
        setIsDragging(false);
        setActiveTab('csv');
        onClose();
    };

    const formatFileSize = (bytes: number): string => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const handleProcessFile = async (file: File) => {
        const lowerName = file.name.toLowerCase();
        if (!lowerName.endsWith('.csv') && !lowerName.endsWith('.txt')) {
            feedback.error('Formato no soportado', 'Por favor selecciona un archivo con extensión .csv o .txt');
            return;
        }

        try {
            setLoading(true);
            setErrorMessage(null);
            const textContent = await file.text();
            const extracted = StudentAccessService.extractStudentEmailsFromText(textContent);

            setSelectedFile({ name: file.name, size: file.size });
            setCsvEmails(extracted);
            setFileProcessedWithoutMatches(extracted.length === 0);

            if (extracted.length === 0) {
                feedback.warning(
                    'Sin coincidencias',
                    'No se encontraron correos con formato @alumnos.utalca.cl en el archivo.'
                );
            }
        } catch (err: any) {
            console.error('Error leyendo archivo CSV:', err);
            setErrorMessage('No se pudo leer el contenido del archivo.');
            feedback.error('Error de lectura', 'Ocurrió un error al procesar el archivo seleccionado.');
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            handleProcessFile(file);
        }
        // Limpiar input para permitir seleccionar el mismo archivo si fue corregido
        e.target.value = '';
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) {
            handleProcessFile(file);
        }
    };

    const handleRemoveFile = () => {
        setSelectedFile(null);
        setCsvEmails([]);
        setFileProcessedWithoutMatches(false);
        setErrorMessage(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (activeEmailsToEnroll.length === 0) {
            setErrorMessage('Ingresa o carga al menos un correo electrónico de estudiante válido.');
            return;
        }

        setLoading(true);
        setErrorMessage(null);

        try {
            const result = await StudentAccessService.addAuthorizedEmails(courseId, activeEmailsToEnroll);

            if (result.added > 0) {
                const msg = result.added === 1
                    ? '1 estudiante autorizado agregado al curso.'
                    : `${result.added} estudiantes agregados exitosamente a la lista blanca.`;

                let detail = '';
                if (result.ignored > 0) {
                    detail = ` (${result.ignored} ya se encontraban registrados).`;
                }

                feedback.success('Acceso configurado', msg + detail);
                onStudentsAdded();
                handleClose();
            } else if (result.ignored > 0 && result.added === 0) {
                feedback.info('Sin cambios', 'Todos los correos del archivo o lista ya estaban autorizados en este curso.');
                handleClose();
            } else if (result.errors.length > 0) {
                setErrorMessage(result.errors.join('. '));
                feedback.error('Error al agregar estudiantes', result.errors[0]);
            } else {
                setErrorMessage('No se pudieron procesar los correos.');
            }
        } catch (error: any) {
            const msg = error.message || 'Error al procesar la lista de estudiantes.';
            setErrorMessage(msg);
            feedback.error('Error', msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            title="Autorizar Estudiantes al Curso"
            maxWidth="xl"
            disableBackdropClick={loading}
        >
            <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                    <p className="text-sm text-neutral leading-relaxed">
                        Autoriza a los estudiantes que podrán acceder a los materiales y evaluaciones de este curso.
                    </p>
                    <div className="p-3.5 bg-sky-50/70 border border-sky-200/60 rounded-xl flex items-start gap-3 text-xs text-sky-950 leading-relaxed">
                        <InfoIcon size={18} className="text-sky-600 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                            <strong>Pre-autorización asíncrona:</strong>
                            <p className="mt-0.5 text-sky-900">
                                Los alumnos no requieren haberse registrado previamente. Al autenticarse con su cuenta institucional, el sistema les concederá acceso inmediato.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Selector de pestañas: Archivo CSV vs Ingreso Manual */}
                <div className="flex border-b border-border/80">
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab('csv');
                            setErrorMessage(null);
                        }}
                        className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                            activeTab === 'csv'
                                ? 'border-primary text-primary'
                                : 'border-transparent text-neutral hover:text-heading'
                        }`}
                    >
                        <UploadCloudIcon size={16} />
                        <span>Cargar Archivo CSV</span>
                        {csvEmails.length > 0 && (
                            <span className="ml-1 px-2 py-0.5 rounded-full text-xs bg-primary/10 text-primary font-bold">
                                {csvEmails.length}
                            </span>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveTab('manual');
                            setErrorMessage(null);
                        }}
                        className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                            activeTab === 'manual'
                                ? 'border-primary text-primary'
                                : 'border-transparent text-neutral hover:text-heading'
                        }`}
                    >
                        <MailIcon size={16} />
                        <span>Ingreso Manual</span>
                        {validManualEmails.length > 0 && (
                            <span className="ml-1 px-2 py-0.5 rounded-full text-xs bg-primary/10 text-primary font-bold">
                                {validManualEmails.length}
                            </span>
                        )}
                    </button>
                </div>

                {/* CONTENIDO PESTAÑA CSV */}
                {activeTab === 'csv' && (
                    <div className="flex flex-col gap-4">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".csv,.txt,text/csv,text/plain"
                            className="hidden"
                            onChange={handleFileChange}
                        />

                        {!selectedFile ? (
                            <div
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDragging(true);
                                }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current?.click()}
                                className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center gap-3 transition-colors cursor-pointer ${
                                    isDragging
                                        ? 'border-primary bg-primary/5'
                                        : 'border-border/80 hover:border-primary/50 bg-secondary/10 hover:bg-secondary/20'
                                }`}
                            >
                                <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                                    <UploadCloudIcon size={24} />
                                </div>
                                <div className="flex flex-col gap-1">
                                    <p className="text-sm font-semibold text-heading">
                                        Haz clic para seleccionar o arrastra tu archivo CSV aquí
                                    </p>
                                    <p className="text-xs text-neutral">
                                        Archivos compatibles: <strong className="text-heading font-medium">.csv</strong> o <strong className="text-heading font-medium">.txt</strong>
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col gap-3">
                                {/* Ficha del archivo cargado */}
                                <div className="flex items-center justify-between p-3.5 bg-secondary/30 border border-border/80 rounded-xl">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                            <FileTextIcon size={20} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-heading truncate">
                                                {selectedFile.name}
                                            </p>
                                            <p className="text-xs text-neutral">
                                                {formatFileSize(selectedFile.size)}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleRemoveFile}
                                        disabled={loading}
                                        className="p-1.5 rounded-lg text-neutral hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                        title="Quitar archivo"
                                    >
                                        <XIcon size={16} />
                                    </button>
                                </div>

                                {/* Vista previa de detecciones */}
                                {csvEmails.length > 0 ? (
                                    <div className="flex flex-col gap-2 p-3.5 bg-emerald-50/70 border border-emerald-200/60 rounded-xl">
                                        <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                                            <CheckIcon size={16} className="text-emerald-600" />
                                            <span>
                                                Se detectaron <strong className="text-emerald-950 font-extrabold">{csvEmails.length}</strong> correos institucionales de alumnos
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pt-1">
                                            {csvEmails.slice(0, 8).map((email) => (
                                                <span
                                                    key={email}
                                                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] bg-white border border-emerald-200 text-emerald-800 font-mono"
                                                >
                                                    {email}
                                                </span>
                                            ))}
                                            {csvEmails.length > 8 && (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] bg-emerald-100/80 text-emerald-900 font-semibold">
                                                    +{csvEmails.length - 8} más
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ) : fileProcessedWithoutMatches ? (
                                    <div className="p-3 bg-amber-50 border border-amber-200/80 rounded-xl text-xs text-amber-900 leading-relaxed">
                                        <strong>No se detectaron correos estudiantiles:</strong> El archivo no contiene direcciones con formato <code className="bg-amber-100 px-1 py-0.5 rounded font-mono">@alumnos.utalca.cl</code>. Verifica que la nómina incluya correos de alumnos de la UTalca.
                                    </div>
                                ) : null}
                            </div>
                        )}

                        <div className="bg-tertiary/40 border border-border/60 rounded-xl p-3 text-xs text-neutral space-y-1">
                            <p className="font-semibold text-heading">Extracción agnóstica de columnas:</p>
                            <p>
                                • El extractor analiza el archivo completo y localiza cualquier correo <strong className="text-heading font-medium">@alumnos.utalca.cl</strong>, sin importar si el archivo tiene separadores por comas o punto y coma, o si contiene columnas extras de nombres, RUT o matrículas.
                            </p>
                        </div>
                    </div>
                )}

                {/* CONTENIDO PESTAÑA MANUAL */}
                {activeTab === 'manual' && (
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-heading uppercase tracking-wider flex items-center gap-1.5">
                                <MailIcon size={14} className="text-neutral" />
                                <span>Correos electrónicos</span>
                            </label>
                            {parsedManualEmails.length > 0 && (
                                <span className="text-xs text-neutral">
                                    <strong className="text-primary">{validManualEmails.length}</strong> detectado{validManualEmails.length === 1 ? '' : 's'}
                                    {invalidManualEmails.length > 0 && (
                                        <span className="text-red-600 font-semibold ml-1.5">
                                            ({invalidManualEmails.length} inválido{invalidManualEmails.length === 1 ? '' : 's'})
                                        </span>
                                    )}
                                </span>
                            )}
                        </div>

                        <div className="relative">
                            <textarea
                                value={rawInput}
                                onChange={(e) => {
                                    setRawInput(e.target.value);
                                    if (errorMessage) setErrorMessage(null);
                                }}
                                placeholder="alumno1@alumnos.utalca.cl, alumno2@alumnos.utalca.cl&#10;o pega una lista de correos..."
                                rows={6}
                                className="input w-full p-3.5 text-sm rounded-xl border border-border focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all font-mono leading-relaxed resize-y"
                                disabled={loading}
                                autoFocus={activeTab === 'manual'}
                            />
                        </div>

                        <p className="text-[11px] text-neutral/80">
                            Separa múltiples correos con saltos de línea, comas o espacios.
                        </p>

                        {invalidManualEmails.length > 0 && (
                            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200/70 text-xs text-amber-900">
                                <strong>Formato no reconocido:</strong> {invalidManualEmails.slice(0, 3).join(', ')}
                                {invalidManualEmails.length > 3 && ` y ${invalidManualEmails.length - 3} más.`}
                            </div>
                        )}
                    </div>
                )}

                {errorMessage && (
                    <p className="text-xs text-red-600 font-medium">
                        {errorMessage}
                    </p>
                )}

                {/* BOTONES DE ACCIÓN */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-border/60">
                    <button
                        type="button"
                        onClick={handleClose}
                        className="btn btn-secondary btn-sm"
                        disabled={loading}
                    >
                        Cancelar
                    </button>
                    <button
                        type="submit"
                        className="btn btn-primary btn-sm flex items-center gap-2"
                        disabled={loading || activeEmailsToEnroll.length === 0}
                    >
                        {loading ? (
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <UserPlusIcon size={16} />
                        )}
                        <span>
                            {loading
                                ? 'Guardando...'
                                : activeEmailsToEnroll.length > 1
                                ? `Autorizar (${activeEmailsToEnroll.length}) Estudiantes`
                                : 'Autorizar Estudiante'}
                        </span>
                    </button>
                </div>
            </form>
        </Modal>
    );
};
