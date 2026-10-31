import React, { useState } from 'react';
import type { TipoBloque, BloqueDocumento } from '@core/types/template.types';
import {
    PlusIcon,
    XIcon,
    FileTextIcon,
    FileCodeIcon,
    ImageIcon,
    TableIcon,
    CheckSquareIcon,
    UsersIcon,
    ListFilterIcon,
} from '@components/icons/react/Icons';

interface AddBlockMenuProps {
    onAddBlock: (bloque: BloqueDocumento) => void;
}

const generateId = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return 'b_' + Math.random().toString(36).substring(2, 11);
};

export const AddBlockMenu: React.FC<AddBlockMenuProps> = ({ onAddBlock }) => {
    const [isOpen, setIsOpen] = useState(false);

    const handleCreateBlock = (tipo: TipoBloque) => {
        let nuevoBloque: BloqueDocumento;

        switch (tipo) {
            case 'ITEM_PREGUNTA':
                nuevoBloque = {
                    id: generateId(),
                    tipo: 'ITEM_PREGUNTA',
                    contenido: {
                        numero: '1',
                        enunciado: 'Enunciado de la nueva pregunta...',
                        puntaje: '1.0 puntos',
                        modalidad: 'SUB_INCISOS',
                        tipo_respuesta: 'LINEAS_PUNTEADAS',
                        cantidad_lineas: 3,
                        opciones_alternativas: [],
                        sub_incisos: [
                            {
                                id: generateId(),
                                letra: 'a',
                                enunciado: 'Sub-inciso a...',
                                puntaje: '0.5 puntos',
                                tipo_respuesta: 'LINEAS_PUNTEADAS',
                                cantidad_lineas: 2,
                            },
                        ],
                    },
                };
                break;

            case 'SECCION_TITULO':
                nuevoBloque = {
                    id: generateId(),
                    tipo: 'SECCION_TITULO',
                    contenido: {
                        numero_seccion: '',
                        titulo: 'Nueva Sección Temática',
                        puntaje_seccion: '',
                        descripcion: '',
                    },
                };
                break;

            case 'CODIGO_FUENTE':
                nuevoBloque = {
                    id: generateId(),
                    tipo: 'CODIGO_FUENTE',
                    contenido: {
                        lenguaje: 'csharp',
                        titulo_archivo: 'codigo.cs',
                        codigo: '// Ingrese aquí su código...',
                    },
                };
                break;

            case 'IMAGEN_FIGURA':
                nuevoBloque = {
                    id: generateId(),
                    tipo: 'IMAGEN_FIGURA',
                    contenido: {
                        url: '',
                        epigrafe: 'Figura. Diagrama explicativo',
                        ancho_porcentaje: 80,
                        alineacion: 'centro',
                    },
                };
                break;

            case 'MATRIZ_RUBRICA': {
                const n1 = generateId();
                const n2 = generateId();
                const n3 = generateId();
                nuevoBloque = {
                    id: generateId(),
                    tipo: 'MATRIZ_RUBRICA',
                    contenido: {
                        mostrar_peso: true,
                        mostrar_resumen_calificacion: true,
                        espacio_retroalimentacion: true,
                        niveles: [
                            { id: n1, titulo: 'INSUFICIENTE', rango_nota: '(1.0 - 3.9)', puntos: 1 },
                            { id: n2, titulo: 'BUENO', rango_nota: '(4.0 - 5.9)', puntos: 3 },
                            { id: n3, titulo: 'EXCELENTE', rango_nota: '(6.0 - 7.0)', puntos: 5 },
                        ],
                        criterios: [
                            {
                                id: generateId(),
                                nombre: 'Criterio Principal',
                                peso_porcentaje: 100,
                                descriptores_por_nivel: {
                                    [n1]: 'No cumple los requisitos mínimos esperados.',
                                    [n2]: 'Cumple adecuadamente con la mayoría de requisitos.',
                                    [n3]: 'Cumplimiento sobresaliente y riguroso.',
                                },
                            },
                        ],
                    },
                };
                break;
            }

            case 'TABLA_LISTA_COTEJO':
                nuevoBloque = {
                    id: generateId(),
                    tipo: 'TABLA_LISTA_COTEJO',
                    contenido: {
                        mostrar_puntajes: true,
                        mostrar_observaciones: true,
                        mostrar_firma_evaluador: true,
                        items: [
                            { id: generateId(), numero: 1, indicador: 'Indicador 1 de verificación...', puntaje_maximo: 2, observaciones_default: '' },
                            { id: generateId(), numero: 2, indicador: 'Indicador 2 de verificación...', puntaje_maximo: 2, observaciones_default: '' },
                        ],
                    },
                };
                break;

            case 'METADATOS_ACTIVIDAD':
                nuevoBloque = {
                    id: generateId(),
                    tipo: 'METADATOS_ACTIVIDAD',
                    contenido: {
                        objetivo: 'Objetivo de la actividad...',
                        metodologia: 'Trabajo individual',
                        herramientas: 'Visual Studio Code',
                        escala_evaluacion: 'Escala de 1 a 7',
                        canal_entrega: 'SmartEval',
                    },
                };
                break;

            case 'DATOS_ESTUDIANTE':
                nuevoBloque = {
                    id: generateId(),
                    tipo: 'DATOS_ESTUDIANTE',
                    contenido: {
                        mostrar_seccion: true,
                        mostrar_nombre: true,
                        mostrar_rut: true,
                        mostrar_matricula: false,
                        mostrar_numero_copia: true,
                        mostrar_firma: false,
                        texto_nombre_placeholder: 'NOMBRE:',
                        etiqueta_seccion: 'SECCION:',
                    },
                };
                break;

            case 'INSTRUCCIONES_GENERALES':
                nuevoBloque = {
                    id: generateId(),
                    tipo: 'INSTRUCCIONES_GENERALES',
                    contenido: {
                        items: ['Instrucción número 1...'],
                        mostrar_alerta_copia: false,
                        texto_alerta_copia: '',
                    },
                };
                break;

            case 'TEXTO_LIBRE':
            default:
                nuevoBloque = {
                    id: generateId(),
                    tipo: 'TEXTO_LIBRE',
                    contenido: {
                        contenido: 'Texto explicativo o anexo adicional...',
                        estilo: 'NORMAL',
                    },
                };
                break;
        }

        onAddBlock(nuevoBloque);
        setIsOpen(false);
    };

    const opciones = [
        { tipo: 'ITEM_PREGUNTA' as TipoBloque, titulo: 'Pregunta de Evaluación', desc: 'Desarrollo, alternativas o sub-incisos fraccionarios', icon: FileTextIcon },
        { tipo: 'SECCION_TITULO' as TipoBloque, titulo: 'Separador de Sección', desc: 'Título temático con puntaje y descripción', icon: ListFilterIcon },
        { tipo: 'CODIGO_FUENTE' as TipoBloque, titulo: 'Código Fuente', desc: 'Bloque monospace formateado (Java, C#, etc.)', icon: FileCodeIcon },
        { tipo: 'IMAGEN_FIGURA' as TipoBloque, titulo: 'Imagen / Diagrama', desc: 'Diagramas UML, capturas con epígrafe formal', icon: ImageIcon },
        { tipo: 'MATRIZ_RUBRICA' as TipoBloque, titulo: 'Matriz de Rúbrica', desc: 'Tabla de criterios ponderados vs niveles de logro', icon: TableIcon },
        { tipo: 'TABLA_LISTA_COTEJO' as TipoBloque, titulo: 'Pauta de Cotejo', desc: 'Lista de chequeo Sí/No con puntajes', icon: CheckSquareIcon },
        { tipo: 'METADATOS_ACTIVIDAD' as TipoBloque, titulo: 'Ficha de Actividad', desc: 'Objetivos, metodología, herramientas y entrega', icon: FileTextIcon },
        { tipo: 'DATOS_ESTUDIANTE' as TipoBloque, titulo: 'Recuadro de Alumno', desc: 'Campos formales de identificación para examen', icon: UsersIcon },
        { tipo: 'INSTRUCCIONES_GENERALES' as TipoBloque, titulo: 'Instrucciones Generales', desc: 'Viñetas de reglas y advertencia de integridad', icon: FileTextIcon },
        { tipo: 'TEXTO_LIBRE' as TipoBloque, titulo: 'Párrafo Libre', desc: 'Texto general, consideraciones especiales o anexos', icon: FileTextIcon },
    ];

    return (
        <div className="relative py-2">
            {!isOpen ? (
                <button
                    type="button"
                    onClick={() => setIsOpen(true)}
                    className="w-full py-3 px-4 border-2 border-dashed border-border/80 hover:border-primary/60 hover:bg-primary/5 rounded-xl text-xs font-bold text-neutral hover:text-primary flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs"
                >
                    <PlusIcon size={16} />
                    <span>Agregar Nuevo Bloque al Documento</span>
                </button>
            ) : (
                <div className="bg-surface border border-border rounded-xl shadow-lg p-4 animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-border/70">
                        <p className="text-xs font-bold uppercase tracking-wider text-heading">
                            Selecciona el tipo de bloque a insertar:
                        </p>
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="p-1 rounded-lg text-neutral hover:bg-tertiary hover:text-heading"
                        >
                            <XIcon size={16} />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {opciones.map((opc) => {
                            const IconComp = opc.icon;
                            return (
                                <button
                                    key={opc.tipo}
                                    type="button"
                                    onClick={() => handleCreateBlock(opc.tipo)}
                                    className="flex items-start gap-3 p-3 rounded-lg border border-border/60 hover:border-primary/50 hover:bg-primary/5 text-left transition-all group cursor-pointer"
                                >
                                    <div className="p-2 rounded-md bg-tertiary/70 group-hover:bg-primary/10 text-neutral group-hover:text-primary transition-colors mt-0.5">
                                        <IconComp size={18} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-heading group-hover:text-primary transition-colors">
                                            {opc.titulo}
                                        </p>
                                        <p className="text-micro text-neutral leading-tight mt-0.5">
                                            {opc.desc}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};
