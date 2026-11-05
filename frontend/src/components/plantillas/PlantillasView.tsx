import React from 'react';
import { navigate } from 'astro:transitions/client';
import {
    FileTextIcon,
    TableIcon,
    CheckSquareIcon,
    FileBadgeIcon,
} from '@components/icons/react/Icons';

interface PlantillasViewProps {
    courseId: string;
    evalId: string;
}

interface PlantillaCardItem {
    id: string;
    tipo: 'PRUEBA' | 'RUBRICA' | 'PAUTA_COTEJO' | 'SOLUCIONARIO';
    titulo: string;
    icono: React.FC<{ size?: number; className?: string }>;
    iconoBg: string;
    descripcion: string;
    tags: string[];
}

export const PlantillasView: React.FC<PlantillasViewProps> = ({ courseId, evalId }) => {
    const basePath = `/docente/curso/${courseId}/evaluacion/${evalId}/plantilla`;

    const plantillas: PlantillaCardItem[] = [
        {
            id: 'prueba',
            tipo: 'PRUEBA',
            titulo: 'Plantilla de Prueba / Control',
            icono: FileTextIcon,
            iconoBg: 'bg-secondary/60 text-primary group-hover:bg-primary group-hover:text-white',
            descripcion:
                'Certamen formal con membrete institucional de la Universidad de Talca, recuadro de datos de estudiante, preguntas de desarrollo pautado, alternativas y sub-incisos con puntajes asignados.',
            tags: ['Membrete UTalca', 'Puntajes Pautados', 'Alternativas', 'QR de Validación'],
        },
        {
            id: 'rubrica',
            tipo: 'RUBRICA',
            titulo: 'Plantilla de Rúbrica Analítica',
            icono: TableIcon,
            iconoBg: 'bg-secondary/60 text-primary group-hover:bg-primary group-hover:text-white',
            descripcion:
                'Matriz estructurada de evaluación con la escala canónica chilena de 5 niveles (1.0 a 7.0), descriptores cualitativos observables por celda y ponderación porcentual acumulada al 100%.',
            tags: ['Escala 1.0 - 7.0', '5 Niveles Canónicos', 'Ponderación 100%', 'Retroalimentación'],
        },
        {
            id: 'pauta_cotejo',
            tipo: 'PAUTA_COTEJO',
            titulo: 'Plantilla de Pauta / Lista de Cotejo',
            icono: CheckSquareIcon,
            iconoBg: 'bg-tertiary text-heading group-hover:bg-primary group-hover:text-white',
            descripcion:
                'Lista de verificación binaria con indicadores observables concretos, puntajes máximos por ítem, campo de observaciones técnicas y recuadro de firma para evaluadores.',
            tags: ['Indicadores Observables', 'Puntajes Máximos', 'Observaciones', 'Firma Evaluador'],
        },
        {
            id: 'solucionario',
            tipo: 'SOLUCIONARIO',
            titulo: 'Plantilla de Solucionario Oficial',
            icono: FileBadgeIcon,
            iconoBg: 'bg-secondary/60 text-primary group-hover:bg-primary group-hover:text-white',
            descripcion:
                'Pauta de corrección oficial con respuestas modelo, justificación conceptual de alternativas, criterios de puntaje parcial y código estructurado.',
            tags: ['Respuestas Modelo', 'Puntaje Parcial', 'Justificación', 'Uso Docente'],
        },
    ];

    const handleSelectPlantilla = (tipo: string) => {
        navigate(`${basePath}?tipo=${tipo}`);
    };

    return (
        <div className="flex flex-col gap-6 max-w-7xl">
            {/* Cabecera */}
            <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-heading tracking-tight">
                    Plantillas Académicas
                </h1>
                <p className="text-sm text-neutral mt-1">
                    Selecciona una plantilla estructurada para redactar y diseñar evaluaciones o instrumentos con estándares institucionales.
                </p>
            </div>

            {/* Grid de Plantillas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {plantillas.map((item) => {
                    const IconComponent = item.icono;
                    return (
                        <div
                            key={item.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleSelectPlantilla(item.tipo)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleSelectPlantilla(item.tipo);
                                }
                            }}
                            className="group relative flex flex-col justify-between bg-surface rounded-2xl border-2 border-border/80 hover:border-primary/60 hover:shadow-lg transition-all duration-200 p-6 cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                            aria-label={`Seleccionar ${item.titulo}`}
                        >
                            <div className="space-y-4">
                                {/* Icono */}
                                <div
                                    className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors duration-200 ${item.iconoBg}`}
                                >
                                    <IconComponent size={24} />
                                </div>

                                {/* Título y Descripción */}
                                <div>
                                    <h3 className="text-base font-bold text-heading group-hover:text-primary transition-colors">
                                        {item.titulo}
                                    </h3>
                                    <p className="text-xs text-neutral mt-2 leading-relaxed">
                                        {item.descripcion}
                                    </p>
                                </div>

                                {/* Tags de características */}
                                <div className="flex flex-wrap gap-1.5 pt-2">
                                    {item.tags.map((tag) => (
                                        <span
                                            key={tag}
                                            className="text-micro font-medium bg-tertiary text-neutral/80 px-2 py-0.5 rounded-md"
                                        >
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
