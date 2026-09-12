import { createClient } from "@supabase/supabase-js";

const isServer = typeof window === "undefined";

// En SSR (Node.js en contenedor Docker) usamos la comunicación interna directa (http://kong:8000).
// En el navegador, usamos la URL pública o el origen actual del navegador (Caddy reverse proxy).
const getSupabaseUrl = () => {
  if (isServer) {
    return (
      process.env.INTERNAL_SUPABASE_URL ||
      import.meta.env.INTERNAL_SUPABASE_URL ||
      import.meta.env.PUBLIC_SUPABASE_URL ||
      "http://kong:8000"
    );
  }
  const publicUrl = import.meta.env.PUBLIC_SUPABASE_URL;
  if (publicUrl && !publicUrl.includes("kong:8000")) {
    return publicUrl;
  }
  return typeof window !== "undefined" ? window.location.origin : "http://localhost:8000";
};

const supabaseUrl = getSupabaseUrl();
const supabaseKey =
  import.meta.env.PUBLIC_SUPABASE_KEY ||
  (isServer ? process.env.PUBLIC_SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || process.env.ANON_KEY : "") ||
  "";

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: !isServer,
    autoRefreshToken: !isServer,
    detectSessionInUrl: !isServer,
  },
});