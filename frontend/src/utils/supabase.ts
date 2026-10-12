import { createClient } from "@supabase/supabase-js";

const isServer = typeof window === "undefined";

// En SSR (Node.js en contenedor Docker) usamos la comunicación interna directa (http://kong:8000).
// En desarrollo nativo o navegador, usamos la URL pública o el origen actual del navegador (Caddy reverse proxy).
const getSupabaseUrl = () => {
  if (isServer) {
    return (
      process.env.INTERNAL_SUPABASE_URL ||
      import.meta.env.INTERNAL_SUPABASE_URL ||
      import.meta.env.PUBLIC_SUPABASE_URL ||
      "http://localhost:8000"
    );
  }
  // En cliente navegador:
  // Si estamos en un túnel de Cloudflare o dominio externo, usar el mismo origen
  if (typeof window !== "undefined") {
    if (window.location.port === "4321") {
      return `http://${window.location.hostname}:8000`;
    }
    if (!window.location.hostname.includes("localhost") && !window.location.hostname.includes("127.0.0.1")) {
      return window.location.origin;
    }
  }
  const publicUrl = import.meta.env.PUBLIC_SUPABASE_URL;
  if (publicUrl && !publicUrl.includes("kong:8000")) {
    return publicUrl;
  }
  return typeof window !== "undefined" ? (window.location.port === "4321" ? `http://${window.location.hostname}:8000` : window.location.origin) : "http://localhost:8000";
};

const supabaseUrl = getSupabaseUrl();
const supabaseKey =
  import.meta.env.PUBLIC_SUPABASE_KEY ||
  import.meta.env.SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.PUBLIC_SUPABASE_ANON_KEY ||
  (isServer
    ? process.env.PUBLIC_SUPABASE_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.ANON_KEY
    : "") ||
  "";

if (!supabaseKey) {
  console.warn("[SmartEval] Advertencia: No se encontró la clave pública de Supabase. Ejecuta 'pnpm run setup' para inicializar variables.");
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: !isServer,
    autoRefreshToken: !isServer,
    detectSessionInUrl: !isServer,
  },
});

const serviceRoleKey =
  (isServer
    ? process.env.SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SERVICE_KEY ||
      import.meta.env.SERVICE_ROLE_KEY ||
      import.meta.env.SUPABASE_SERVICE_ROLE_KEY
    : "") || "";

/**
 * Retorna un cliente de Supabase con permisos de administración (service_role)
 * exclusivo para ejecución segura en endpoints de servidor (SSR / Node.js).
 */
export const getAdminClient = () => {
  if (!isServer) {
    throw new Error("getAdminClient solo puede ejecutarse en el entorno del servidor.");
  }
  return createClient(supabaseUrl, serviceRoleKey || supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
};