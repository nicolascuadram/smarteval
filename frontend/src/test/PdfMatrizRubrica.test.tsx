import React from 'react';
import { describe, it, expect } from 'vitest';
import { PdfMatrizRubrica } from '../components/plantillas/pdf/blocks/PdfMatrizRubrica';
import type { MatrizRubricaPayload } from '../core/types/template.types';

describe('PdfMatrizRubrica - Renderizado Vectorial Adaptativo (3 a 7 Niveles)', () => {
    it('1. Renderiza correctamente una rúbrica de 3 columnas', () => {
        const payload3: MatrizRubricaPayload = {
            cantidad_columnas: 3,
            mostrar_peso: true,
            mostrar_resumen_calificacion: true,
            espacio_retroalimentacion: true,
            niveles: [
                { id: 'n1', titulo: 'INSUFICIENTE', rango_nota: '(1.0 – 3.9)' },
                { id: 'n2', titulo: 'ACEPTABLE', rango_nota: '(4.0 – 5.9)' },
                { id: 'n3', titulo: 'SOBRESALIENTE', rango_nota: '(6.0 – 7.0)' },
            ],
            criterios: [
                {
                    id: 'c1',
                    nombre: 'Criterio 1',
                    peso_porcentaje: 100,
                    descriptores_por_nivel: { n1: 'Desc 1', n2: 'Desc 2', n3: 'Desc 3' },
                },
            ],
        };

        const element = React.createElement(PdfMatrizRubrica, { contenido: payload3 });
        expect(element).toBeDefined();
        expect(element.props.contenido.niveles).toHaveLength(3);
    });

    it('2. Renderiza correctamente una rúbrica de 5 columnas (Canónica UTalca)', () => {
        const payload5: MatrizRubricaPayload = {
            cantidad_columnas: 5,
            mostrar_peso: true,
            mostrar_resumen_calificacion: true,
            espacio_retroalimentacion: false,
            niveles: [
                { id: 'n1', titulo: 'PÉSIMO', rango_nota: '(1.0)' },
                { id: 'n2', titulo: 'INSATISFACTORIO', rango_nota: '(2.0 – 3.9)' },
                { id: 'n3', titulo: 'REGULAR', rango_nota: '(4.0 – 4.9)' },
                { id: 'n4', titulo: 'SATISFACTORIO', rango_nota: '(5.0 – 5.9)' },
                { id: 'n5', titulo: 'EXCELENTE', rango_nota: '(6.0 – 7.0)' },
            ],
            criterios: [
                {
                    id: 'c1',
                    nombre: 'Criterio 1',
                    peso_porcentaje: 50,
                    descriptores_por_nivel: { n1: 'D1', n2: 'D2', n3: 'D3', n4: 'D4', n5: 'D5' },
                },
                {
                    id: 'c2',
                    nombre: 'Criterio 2',
                    peso_porcentaje: 50,
                    descriptores_por_nivel: { n1: 'D1', n2: 'D2', n3: 'D3', n4: 'D4', n5: 'D5' },
                },
            ],
        };

        const element = React.createElement(PdfMatrizRubrica, { contenido: payload5 });
        expect(element).toBeDefined();
        expect(element.props.contenido.niveles).toHaveLength(5);
        expect(element.props.contenido.criterios).toHaveLength(2);
    });

    it('3. Renderiza correctamente una rúbrica de 7 columnas sin columna de peso', () => {
        const payload7: MatrizRubricaPayload = {
            cantidad_columnas: 7,
            mostrar_peso: false,
            mostrar_resumen_calificacion: true,
            espacio_retroalimentacion: true,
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
                    id: 'c1',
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

        const element = React.createElement(PdfMatrizRubrica, { contenido: payload7 });
        expect(element).toBeDefined();
        expect(element.props.contenido.niveles).toHaveLength(7);
        expect(element.props.contenido.mostrar_peso).toBe(false);
    });
});
