import type { APIRoute } from 'astro';
import { getAiServiceUrl } from '../../../utils/ai-service';


export const GET: APIRoute = async () => {
    const aiUrl = getAiServiceUrl();

    try {
        const res = await fetch(`${aiUrl}/api/v1/admin/config`);
        if (!res.ok) {
            throw new Error(`AI Service status ${res.status}`);
        }
        const data = await res.json();
        
        // Entregar únicamente la lista pública de LLMs disponibles y el modelo por defecto
        return new Response(
            JSON.stringify({
                models: data.modelos_llm_disponibles || [],
                default_model: data.modelo_llm_defecto || 'google/gemini-2.5-flash',
            }),
            {
                status: 200,
                headers: {
                    'Content-Type': 'application/json',
                    'Cache-Control': 'public, max-age=60',
                },
            }
        );
    } catch (err: any) {
        console.error('[Models-Available] Error al consultar modelos disponibles:', err);
        // Fallback predeterminado de seguridad
        return new Response(
            JSON.stringify({
                models: [
                    {
                        id: 'google/gemini-2.5-flash',
                        nombre: 'Gemini 2.5 Flash',
                        es_defecto: true,
                        es_gratuito: false,
                        descripcion: 'Rápido y excelente precisión para rúbricas',
                    },
                    {
                        id: 'deepseek/deepseek-v4-flash:free',
                        nombre: 'DeepSeek V4 Flash (Free)',
                        es_defecto: false,
                        es_gratuito: true,
                        descripcion: 'Gratuito, veloz y excelente razonamiento',
                    },
                ],
                default_model: 'google/gemini-2.5-flash',
            }),
            {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            }
        );
    }
};
