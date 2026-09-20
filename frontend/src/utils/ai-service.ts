import fs from 'node:fs';

/**
 * Obtiene la URL base para el microservicio de IA (FastAPI).
 * 
 * Si el servidor SSR se ejecuta en desarrollo local fuera de Docker (ej: 'pnpm run dev'),
 * el nombre de host 'ai-service' no se puede resolver mediante el DNS de la máquina host.
 * En dicho caso, se conmuta automáticamente hacia 'localhost:8001'.
 * 
 * Cuando se ejecuta dentro del contenedor Docker de producción o docker-compose,
 * la presencia de '/.dockerenv' preserva 'http://ai-service:8001'.
 */
export const getAiServiceUrl = (): string => {
    let url = (
        process.env.AI_SERVICE_URL ||
        import.meta.env.AI_SERVICE_URL ||
        'http://localhost:8001'
    ).trim();

    let isInsideDocker = false;
    try {
        isInsideDocker = fs.existsSync('/.dockerenv');
    } catch {
        isInsideDocker = false;
    }

    if (!isInsideDocker && url.includes('ai-service')) {
        url = url.replace('//ai-service', '//localhost');
    }

    return url;
};
