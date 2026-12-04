import { describe, it, expect, vi, beforeEach } from 'vitest';
import { supabase } from '../utils/supabase';
import { StudentAccessService } from '../services/academic/StudentAccessService';

vi.mock('../utils/supabase', () => {
    return {
        supabase: {
            from: vi.fn(),
            rpc: vi.fn(),
        },
    };
});

describe('StudentAccessService - Ingesta de Estudiantes y CSV', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('1. extractStudentEmailsFromText (Extracción Agnóstica de Correos)', () => {
        it('debe retornar un arreglo vacío ante entradas vacías, nulas o no válidas', () => {
            expect(StudentAccessService.extractStudentEmailsFromText('')).toEqual([]);
            expect(StudentAccessService.extractStudentEmailsFromText('   ')).toEqual([]);
            expect(StudentAccessService.extractStudentEmailsFromText(null as any)).toEqual([]);
            expect(StudentAccessService.extractStudentEmailsFromText(undefined as any)).toEqual([]);
        });

        it('debe extraer correos desde un archivo CSV estándar delimitado por comas', () => {
            const csv = `RUT,Nombre,Email,Matricula
19.123.456-7,Juan Pérez,juan.perez@alumnos.utalca.cl,20220101
20.987.654-3,María González,maria.gonzalez@alumnos.utalca.cl,20220102`;

            const result = StudentAccessService.extractStudentEmailsFromText(csv);

            expect(result).toEqual([
                'juan.perez@alumnos.utalca.cl',
                'maria.gonzalez@alumnos.utalca.cl',
            ]);
        });

        it('debe extraer correos desde un archivo CSV delimitado por punto y coma con comillas (formato Excel regional)', () => {
            const csv = `"ID";"Nombre Completo";"Correo Institucional";"Carrera"
"1";"Carlos Silva";"carlos.silva@alumnos.utalca.cl";"Ingeniería Civil en Computación"
"2";"Francisca Soto";"francisca.soto@alumnos.utalca.cl";"Ingeniería Civil Industrial"`;

            const result = StudentAccessService.extractStudentEmailsFromText(csv);

            expect(result).toEqual([
                'carlos.silva@alumnos.utalca.cl',
                'francisca.soto@alumnos.utalca.cl',
            ]);
        });

        it('debe extraer correos independientemente de la columna donde se ubiquen', () => {
            const mixedCsv = `Col1,Col2,Col3
estudiante.uno@alumnos.utalca.cl,Dato,123
Dato,estudiante.dos@alumnos.utalca.cl,456
Dato,789,estudiante.tres@alumnos.utalca.cl`;

            const result = StudentAccessService.extractStudentEmailsFromText(mixedCsv);

            expect(result).toEqual([
                'estudiante.uno@alumnos.utalca.cl',
                'estudiante.dos@alumnos.utalca.cl',
                'estudiante.tres@alumnos.utalca.cl',
            ]);
        });

        it('debe ignorar estrictamente correos docentes (@utalca.cl) y dominios externos o comerciales', () => {
            const mixedText = `
                profesor.titular@utalca.cl
                coordinador@utalca.cl
                alumno.regular@alumnos.utalca.cl
                alumno.externo@gmail.com
                otro.correo@hotmail.com
                segundo.alumno@alumnos.utalca.cl
                admin@smarteval.cl
            `;

            const result = StudentAccessService.extractStudentEmailsFromText(mixedText);

            expect(result).toEqual([
                'alumno.regular@alumnos.utalca.cl',
                'segundo.alumno@alumnos.utalca.cl',
            ]);
        });

        it('debe normalizar mayúsculas a minúsculas y desduplicar correos repetidos', () => {
            const csvWithDuplicates = `
                JUAN.PEREZ@ALUMNOS.UTALCA.CL
                juan.perez@alumnos.utalca.cl
                Juan.Perez@Alumnos.Utalca.Cl
                ANA.GOMEZ@ALUMNOS.UTALCA.CL
            `;

            const result = StudentAccessService.extractStudentEmailsFromText(csvWithDuplicates);

            expect(result).toHaveLength(2);
            expect(result).toContain('juan.perez@alumnos.utalca.cl');
            expect(result).toContain('ana.gomez@alumnos.utalca.cl');
        });

        it('debe soportar texto plano con separadores por tabulaciones o saltos de línea', () => {
            const tsvText = `101\tPedro Pascal\tpedro.pascal@alumnos.utalca.cl\tActivo\n102\tDaniela Vega\tdaniela.vega@alumnos.utalca.cl\tActivo`;

            const result = StudentAccessService.extractStudentEmailsFromText(tsvText);

            expect(result).toEqual([
                'pedro.pascal@alumnos.utalca.cl',
                'daniela.vega@alumnos.utalca.cl',
            ]);
        });

        it('debe retornar lista vacía si el archivo no contiene ningún correo estudiantil válido', () => {
            const noStudentCsv = `RUT,Nombre,Nota1,Nota2
11.111.111-1,Juan,6.5,7.0
22.222.222-2,Pedro,5.0,4.5`;

            const result = StudentAccessService.extractStudentEmailsFromText(noStudentCsv);
            expect(result).toEqual([]);
        });
    });

    describe('2. addAuthorizedEmails (Inserción en Lote y Control de Duplicados)', () => {
        it('debe retornar resultado vacío si no se proporcionan correos o curso', async () => {
            const res1 = await StudentAccessService.addAuthorizedEmails('', ['alumno@alumnos.utalca.cl']);
            expect(res1.added).toBe(0);

            const res2 = await StudentAccessService.addAuthorizedEmails('curso-123', []);
            expect(res2.added).toBe(0);
        });

        it('debe insertar correos no existentes y omitir los que ya figuran en la lista blanca', async () => {
            const mockExisting = [
                { correo_autorizado: 'existente@alumnos.utalca.cl' },
            ];

            const fromMock = vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                    eq: vi.fn().mockResolvedValue({ data: mockExisting, error: null }),
                }),
                insert: vi.fn().mockReturnValue({
                    select: vi.fn().mockResolvedValue({
                        data: [{ id: 'new-id-1' }],
                        error: null,
                    }),
                }),
            });

            (supabase.from as any).mockImplementation(fromMock);

            const input = [
                'existente@alumnos.utalca.cl',
                'nuevo@alumnos.utalca.cl',
            ];

            const result = await StudentAccessService.addAuthorizedEmails('curso-uuid', input);

            expect(result.added).toBe(1);
            expect(result.ignored).toBe(1);
            expect(result.errors).toEqual([]);
        });

        it('debe rechazar correos que no terminen en @alumnos.utalca.cl como @gmail.com o @utalca.cl (UX-04.3)', async () => {
            const result = await StudentAccessService.addAuthorizedEmails('curso-uuid', [
                'externo@gmail.com',
                'docente@utalca.cl',
            ]);

            expect(result.added).toBe(0);
            expect(result.ignored).toBe(0);
            expect(result.errors).toHaveLength(2);
            expect(result.errors[0]).toContain('@alumnos.utalca.cl');
            expect(result.errors[1]).toContain('@alumnos.utalca.cl');
            expect(supabase.from).not.toHaveBeenCalled();
        });
    });
});
