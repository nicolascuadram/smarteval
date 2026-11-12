/**
 * Utilidades para manejo y estandarización de períodos académicos (formato YYYY-S).
 */

/**
 * Retorna el período académico activo correspondiente a una fecha dada.
 * Meses 0-5 (Enero a Junio) -> Semestre 1.
 * Meses 6-11 (Julio a Diciembre) -> Semestre 2.
 */
export function getCurrentPeriod(date: Date = new Date()): string {
    const year = date.getFullYear();
    const month = date.getMonth(); // 0 = Enero, 6 = Julio
    const semester = month < 6 ? 1 : 2;
    return `${year}-${semester}`;
}

/**
 * Parsea un período académico en formato YYYY-S.
 */
export function parsePeriod(period: string): { year: number; semester: number } | null {
    if (!period || typeof period !== 'string') return null;
    const match = period.trim().match(/^(\d{4})-(\d)$/);
    if (!match) return null;
    return {
        year: parseInt(match[1], 10),
        semester: parseInt(match[2], 10),
    };
}

/**
 * Compara dos períodos académicos.
 * Retorna > 0 si a > b, < 0 si a < b, 0 si son iguales.
 */
export function comparePeriods(a: string, b: string): number {
    const parsedA = parsePeriod(a);
    const parsedB = parsePeriod(b);

    if (!parsedA && !parsedB) return (a || '').localeCompare(b || '');
    if (!parsedA) return -1;
    if (!parsedB) return 1;

    if (parsedA.year !== parsedB.year) {
        return parsedA.year - parsedB.year;
    }
    return parsedA.semester - parsedB.semester;
}

/**
 * Retorna los períodos académicos disponibles centrados en el año actual (año anterior, actual y siguiente).
 * Se ordenan de más reciente a más antiguo (descendente).
 * Si se especifica un período existente fuera de rango, se incluye para preservar compatibilidad con cursos históricos.
 */
export function getAvailablePeriods(date: Date = new Date(), existingPeriod?: string): string[] {
    const currentYear = date.getFullYear();
    const years = [currentYear - 1, currentYear, currentYear + 1];
    const periods: string[] = [];

    // Generar en orden descendente (más recientes y futuros primero)
    for (let i = years.length - 1; i >= 0; i--) {
        const y = years[i];
        periods.push(`${y}-2`);
        periods.push(`${y}-1`);
    }

    if (existingPeriod && !periods.includes(existingPeriod)) {
        periods.push(existingPeriod);
        periods.sort((a, b) => comparePeriods(b, a));
    }

    return periods;
}
