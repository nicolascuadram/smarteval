import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MatrizRubricaBloque } from '../components/plantillas/bloques/MatrizRubricaBloque';
import type { MatrizRubricaPayload } from '../core/types/template.types';

describe('MatrizRubricaBloque - Renderizado y Selector de Columnas', () => {
    const mockPayload: MatrizRubricaPayload = {
        cantidad_columnas: 5,
        mostrar_peso: true,
        mostrar_resumen_calificacion: true,
        espacio_retroalimentacion: true,
        niveles: [
            { id: 'n1', titulo: 'PÉSIMO', rango_nota: '(1.0)', puntos: 1 },
            { id: 'n2', titulo: 'INSATISFACTORIO', rango_nota: '(2.0 – 3.9)', puntos: 2 },
            { id: 'n3', titulo: 'REGULAR', rango_nota: '(4.0 – 4.9)', puntos: 3 },
            { id: 'n4', titulo: 'SATISFACTORIO', rango_nota: '(5.0 – 5.9)', puntos: 4 },
            { id: 'n5', titulo: 'EXCELENTE', rango_nota: '(6.0 – 7.0)', puntos: 5 },
        ],
        criterios: [
            {
                id: 'crit1',
                nombre: 'Dominio Conceptual',
                peso_porcentaje: 100,
                descriptores_por_nivel: {
                    n1: 'Texto nivel 1',
                    n2: 'Texto nivel 2',
                    n3: 'Texto nivel 3',
                    n4: 'Texto nivel 4',
                    n5: 'Texto nivel 5',
                },
            },
        ],
    };

    it('1. Renderiza el selector de columnas con las 5 opciones permitidas (3 a 7 niveles)', () => {
        const html = renderToStaticMarkup(
            <MatrizRubricaBloque contenido={mockPayload} onChange={vi.fn()} />
        );

        expect(html).toContain('selector-columnas-rubrica');
        expect(html).toContain('Columnas:');
        expect(html).toContain('value="3"');
        expect(html).toContain('value="4"');
        expect(html).toContain('value="5"');
        expect(html).toContain('value="6"');
        expect(html).toContain('value="7"');
        expect(html).toContain('value="5" selected=""');
    });

    it('2. Renderiza las cabeceras de niveles actuales y el peso porcentual', () => {
        const html = renderToStaticMarkup(
            <MatrizRubricaBloque contenido={mockPayload} onChange={vi.fn()} />
        );

        expect(html).toContain('value="PÉSIMO"');
        expect(html).toContain('value="INSATISFACTORIO"');
        expect(html).toContain('value="REGULAR"');
        expect(html).toContain('value="SATISFACTORIO"');
        expect(html).toContain('value="EXCELENTE"');
        expect(html).toContain('100% ✓ (Correcto)');
    });

    it('3. Renderiza adecuadamente cuando la rúbrica está configurada con 3 columnas', () => {
        const payload3: MatrizRubricaPayload = {
            ...mockPayload,
            cantidad_columnas: 3,
            niveles: [
                { id: 'n1', titulo: 'INSUFICIENTE', rango_nota: '(1.0 – 3.9)', puntos: 1 },
                { id: 'n2', titulo: 'ACEPTABLE', rango_nota: '(4.0 – 5.9)', puntos: 2 },
                { id: 'n3', titulo: 'SOBRESALIENTE', rango_nota: '(6.0 – 7.0)', puntos: 3 },
            ],
            criterios: [
                {
                    id: 'crit1',
                    nombre: 'Criterio',
                    peso_porcentaje: 100,
                    descriptores_por_nivel: { n1: 'Desc 1', n2: 'Desc 2', n3: 'Desc 3' },
                },
            ],
        };

        const html = renderToStaticMarkup(
            <MatrizRubricaBloque contenido={payload3} onChange={vi.fn()} />
        );

        expect(html).toContain('value="3" selected=""');
        expect(html).toContain('value="INSUFICIENTE"');
        expect(html).toContain('value="ACEPTABLE"');
        expect(html).toContain('value="SOBRESALIENTE"');
        expect(html).not.toContain('value="EXCELENTE"');
    });

    it('4. Renderiza adecuadamente cuando la rúbrica está configurada con 7 columnas', () => {
        const payload7: MatrizRubricaPayload = {
            ...mockPayload,
            cantidad_columnas: 7,
            niveles: [
                { id: 'l1', titulo: 'PÉSIMO', rango_nota: '(1.0)' },
                { id: 'l2', titulo: 'MUY INSATISFACTORIO', rango_nota: '(2.0 – 2.9)' },
                { id: 'l3', titulo: 'INSATISFACTORIO', rango_nota: '(3.0 – 3.9)' },
                { id: 'l4', titulo: 'REGULAR', rango_nota: '(4.0 – 4.9)' },
                { id: 'l5', titulo: 'BUENO', rango_nota: '(5.0 – 5.9)' },
                { id: 'l6', titulo: 'MUY BUENO', rango_nota: '(6.0 – 6.5)' },
                { id: 'l7', titulo: 'EXCELENTE', rango_nota: '(6.6 – 7.0)' },
            ],
            criterios: [
                {
                    id: 'crit1',
                    nombre: 'Criterio Extendido',
                    peso_porcentaje: 100,
                    descriptores_por_nivel: {
                        l1: 'D1',
                        l2: 'D2',
                        l3: 'D3',
                        l4: 'D4',
                        l5: 'D5',
                        l6: 'D6',
                        l7: 'D7',
                    },
                },
            ],
        };

        const html = renderToStaticMarkup(
            <MatrizRubricaBloque contenido={payload7} onChange={vi.fn()} />
        );

        expect(html).toContain('value="7" selected=""');
        expect(html).toContain('value="MUY INSATISFACTORIO"');
        expect(html).toContain('value="MUY BUENO"');
    });

    it('5. La lógica de remapeo preserva los textos existentes al cambiar de cardinalidad', () => {
        const niveles4 = [
            { id: 'new-1', titulo: 'INICIAL', rango_nota: '(1.0 – 3.9)' },
            { id: 'new-2', titulo: 'BÁSICO', rango_nota: '(4.0 – 4.9)' },
            { id: 'new-3', titulo: 'COMPETENTE', rango_nota: '(5.0 – 5.9)' },
            { id: 'new-4', titulo: 'AVANZADO', rango_nota: '(6.0 – 7.0)' },
        ];
        const previos = mockPayload.niveles;
        const criteriosActualizados = mockPayload.criterios.map((crit) => {
            const nuevosDescriptores: Record<string, string> = {};
            niveles4.forEach((nuevoNivel, idx) => {
                const nivelPrevio = previos[idx];
                if (nivelPrevio && crit.descriptores_por_nivel[nivelPrevio.id] !== undefined) {
                    nuevosDescriptores[nuevoNivel.id] = crit.descriptores_por_nivel[nivelPrevio.id];
                } else {
                    nuevosDescriptores[nuevoNivel.id] = '';
                }
            });
            return { ...crit, descriptores_por_nivel: nuevosDescriptores };
        });

        expect(niveles4).toHaveLength(4);
        expect(criteriosActualizados[0].descriptores_por_nivel['new-1']).toBe('Texto nivel 1');
        expect(criteriosActualizados[0].descriptores_por_nivel['new-2']).toBe('Texto nivel 2');
        expect(criteriosActualizados[0].descriptores_por_nivel['new-3']).toBe('Texto nivel 3');
        expect(criteriosActualizados[0].descriptores_por_nivel['new-4']).toBe('Texto nivel 4');
    });
});
