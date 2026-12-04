import { describe, it, expect } from 'vitest';
import {
    obtenerNivelesPorDefecto,
    crearPresetRubrica,
    crearPresetPrueba,
    crearPresetPautaCotejo,
} from '../services/documents/templatePresets';
import type {
    MatrizRubricaPayload,
    TablaListaCotejoPayload,
} from '../core/types/template.types';

describe('templatePresets - obtenerNivelesPorDefecto', () => {
    it('debe generar exactamente 3 niveles con títulos canónicos correctos', () => {
        const niveles = obtenerNivelesPorDefecto(3);
        expect(niveles).toHaveLength(3);
        expect(niveles.map((n) => n.titulo)).toEqual(['INSUFICIENTE', 'ACEPTABLE', 'SOBRESALIENTE']);
        expect(niveles[0].rango_nota).toBe('(1.0 – 3.9)');
        expect(niveles[1].rango_nota).toBe('(4.0 – 5.9)');
        expect(niveles[2].rango_nota).toBe('(6.0 – 7.0)');
    });

    it('debe generar exactamente 4 niveles para evaluación por competencias', () => {
        const niveles = obtenerNivelesPorDefecto(4);
        expect(niveles).toHaveLength(4);
        expect(niveles.map((n) => n.titulo)).toEqual(['INICIAL', 'BÁSICO', 'COMPETENTE', 'AVANZADO']);
    });

    it('debe generar exactamente 5 niveles para la escala canónica UTalca', () => {
        const niveles = obtenerNivelesPorDefecto(5);
        expect(niveles).toHaveLength(5);
        expect(niveles.map((n) => n.titulo)).toEqual([
            'PÉSIMO',
            'INSATISFACTORIO',
            'REGULAR',
            'SATISFACTORIO',
            'EXCELENTE',
        ]);
        expect(niveles[0].rango_nota).toBe('(1.0)');
        expect(niveles[4].rango_nota).toBe('(6.0 – 7.0)');
    });

    it('debe generar exactamente 6 niveles para evaluación granular', () => {
        const niveles = obtenerNivelesPorDefecto(6);
        expect(niveles).toHaveLength(6);
        expect(niveles.map((n) => n.titulo)).toEqual([
            'MUY DEFICIENTE',
            'DEFICIENTE',
            'ACEPTABLE',
            'BUENO',
            'MUY BUENO',
            'EXCELENTE',
        ]);
    });

    it('debe generar exactamente 7 niveles para evaluación exhaustiva', () => {
        const niveles = obtenerNivelesPorDefecto(7);
        expect(niveles).toHaveLength(7);
        expect(niveles.map((n) => n.titulo)).toEqual([
            'PÉSIMO',
            'MUY INSATISFACTORIO',
            'INSATISFACTORIO',
            'REGULAR',
            'BUENO',
            'MUY BUENO',
            'EXCELENTE',
        ]);
    });

    it('debe acotar a 3 niveles cuando se solicita una cantidad inferior a 3', () => {
        const niveles = obtenerNivelesPorDefecto(1);
        expect(niveles).toHaveLength(3);
        expect(niveles[0].titulo).toBe('INSUFICIENTE');
    });

    it('debe acotar a 7 niveles cuando se solicita una cantidad superior a 7', () => {
        const niveles = obtenerNivelesPorDefecto(10);
        expect(niveles).toHaveLength(7);
        expect(niveles[6].titulo).toBe('EXCELENTE');
    });

    it('debe asignar IDs únicos y no vacíos a cada nivel', () => {
        const niveles = obtenerNivelesPorDefecto(5);
        const ids = new Set(niveles.map((n) => n.id));
        expect(ids.size).toBe(5);
        niveles.forEach((n) => {
            expect(n.id).toBeTruthy();
        });
    });

    it('crearPresetRubrica debe inicializar una matriz con cantidad_columnas en 5 y 5 niveles', () => {
        const preset = crearPresetRubrica({
            cursoNombre: 'Algoritmos y Estructuras de Datos',
            cursoCodigo: 'ICC-2026',
        });
        expect(preset.tipo_plantilla).toBe('RUBRICA');
        const bloqueRubrica = preset.bloques.find((b) => b.tipo === 'MATRIZ_RUBRICA');
        expect(bloqueRubrica).toBeDefined();
        const matriz = bloqueRubrica?.contenido as MatrizRubricaPayload;
        expect(matriz.cantidad_columnas).toBe(5);
        expect(matriz.niveles).toHaveLength(5);
        expect(matriz.criterios.length).toBeGreaterThan(0);
    });

    it('DATOS_ESTUDIANTE no debe contener mostrar_firma y TABLA_LISTA_COTEJO debe preservar mostrar_firma_evaluador (TECH-01)', () => {
        const presetPrueba = crearPresetPrueba({
            cursoNombre: 'Ingeniería de Software',
            cursoCodigo: 'ICC-400',
        });
        const datosPrueba = presetPrueba.bloques.find((b) => b.tipo === 'DATOS_ESTUDIANTE');
        expect(datosPrueba).toBeDefined();
        expect(datosPrueba?.contenido).not.toHaveProperty('mostrar_firma');

        const presetCotejo = crearPresetPautaCotejo({
            cursoNombre: 'Ingeniería de Software',
            cursoCodigo: 'ICC-400',
        });
        const datosCotejo = presetCotejo.bloques.find((b) => b.tipo === 'DATOS_ESTUDIANTE');
        expect(datosCotejo).toBeDefined();
        expect(datosCotejo?.contenido).not.toHaveProperty('mostrar_firma');

        const tablaCotejo = presetCotejo.bloques.find((b) => b.tipo === 'TABLA_LISTA_COTEJO');
        expect(tablaCotejo).toBeDefined();
        const contenidoTabla = tablaCotejo?.contenido as TablaListaCotejoPayload;
        expect(contenidoTabla.mostrar_firma_evaluador).toBe(true);
    });
});
