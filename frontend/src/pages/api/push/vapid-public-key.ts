import type { APIRoute } from 'astro';

export const GET: APIRoute = async () => {
    const publicKey =
        process.env.VAPID_PUBLIC_KEY ||
        import.meta.env.VAPID_PUBLIC_KEY ||
        process.env.PUBLIC_VAPID_KEY ||
        import.meta.env.PUBLIC_VAPID_KEY;

    if (!publicKey) {
        return new Response(
            JSON.stringify({ error: 'Clave VAPID pública no configurada en el servidor.' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }

    return new Response(
        JSON.stringify({ publicKey }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
};
