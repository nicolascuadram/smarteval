#!/usr/bin/env node
/**
 * SmartEval — Script de Detección y Sincronización Dinámica del Túnel Cloudflare
 *
 * Funcionalidades:
 *   1. Extrae dinámicamente la URL pública asignada por Cloudflare Quick Tunnel.
 *   2. Espera de forma resiliente (hasta 15s) a que el túnel esté en línea.
 *   3. Sincroniza automáticamente 'API_EXTERNAL_URL' y 'SITE_URL' en '.env'.
 *   4. Reinicia el contenedor 'supabase-auth' para que los enlaces de correo
 *      (recuperación de contraseña y confirmación) usen el dominio HTTPS válido sin SSL errors.
 *   5. Permite restablecer el entorno local ejecutando: node scripts/tunnel-url.mjs --reset
 */

import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const envPath = path.resolve(rootDir, ".env");

const isResetMode = process.argv.includes("--reset") || process.argv.includes("--local");

// -------------------------------------------------------------
// MODO RESET: Volver a la URL base configurada (localhost o dominio de producción)
// -------------------------------------------------------------
if (isResetMode) {
  if (fs.existsSync(envPath)) {
    let content = fs.readFileSync(envPath, "utf-8");
    let changed = false;

    // Detectar si el entorno tiene un dominio de producción configurado o usa localhost
    const domainMatch = content.match(/^PROXY_DOMAIN=(.*)$/m);
    const configuredDomain = domainMatch && domainMatch[1].trim() ? domainMatch[1].trim() : "localhost";
    const targetUrl = configuredDomain === "localhost" ? "https://localhost" : `https://${configuredDomain}`;

    const expectedApi = `API_EXTERNAL_URL=${targetUrl}`;
    const expectedSite = `SITE_URL=${targetUrl}`;

    if (!content.includes(expectedApi)) {
      content = content.replace(/^API_EXTERNAL_URL=.*$/m, expectedApi);
      changed = true;
    }
    if (!content.includes(expectedSite)) {
      content = content.replace(/^SITE_URL=.*$/m, expectedSite);
      changed = true;
    }

    if (changed) {
      fs.writeFileSync(envPath, content, "utf-8");
      console.log(`[SmartEval] ✓ URLs en '.env' restablecidas a '${targetUrl}'`);
      try {
        execSync("docker compose up -d auth", { cwd: rootDir, stdio: "ignore" });
        console.log(`[SmartEval] ✓ Contenedor 'supabase-auth' sincronizado con ${targetUrl}.`);
      } catch {
        // Si docker no está corriendo, se ignora silenciosamente
      }
    }
  }
  process.exit(0);
}

// -------------------------------------------------------------
// MODO TÚNEL: Detección y Sincronización Automática
// -------------------------------------------------------------
function getTunnelUrl() {
  try {
    const output = execSync("docker compose logs tunnel --tail 100", {
      cwd: rootDir,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });

    const matches = output.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g);
    if (matches && matches.length > 0) {
      return matches[matches.length - 1];
    }
  } catch (error) {
    // El contenedor puede estar iniciando aún
  }
  return null;
}

async function main() {
  let tunnelUrl = getTunnelUrl();
  const maxWaitMs = 15000;
  const pollIntervalMs = 1000;
  let elapsed = 0;

  if (!tunnelUrl) {
    process.stdout.write("[SmartEval] Esperando conexión con Cloudflare Quick Tunnel");
    while (!tunnelUrl && elapsed < maxWaitMs) {
      await new Promise((r) => setTimeout(r, pollIntervalMs));
      elapsed += pollIntervalMs;
      process.stdout.write(".");
      tunnelUrl = getTunnelUrl();
    }
    console.log("");
  }

  if (!tunnelUrl) {
    console.log("\n[!] No se encontró ninguna URL de túnel en los logs recientes.");
    console.log("    Asegúrate de haber iniciado el servicio con: pnpm run tunnel\n");
    process.exit(1);
  }

  // Sincronizar en .env si es necesario
  if (fs.existsSync(envPath)) {
    let content = fs.readFileSync(envPath, "utf-8");
    let needsUpdate = false;

    const currentApiMatch = content.match(/^API_EXTERNAL_URL=(.*)$/m);
    const currentSiteMatch = content.match(/^SITE_URL=(.*)$/m);

    const currentApi = currentApiMatch ? currentApiMatch[1].trim() : "";
    const currentSite = currentSiteMatch ? currentSiteMatch[1].trim() : "";

    if (currentApi !== tunnelUrl) {
      content = content.replace(/^API_EXTERNAL_URL=.*$/m, `API_EXTERNAL_URL=${tunnelUrl}`);
      needsUpdate = true;
    }
    if (currentSite !== tunnelUrl) {
      content = content.replace(/^SITE_URL=.*$/m, `SITE_URL=${tunnelUrl}`);
      needsUpdate = true;
    }

    if (needsUpdate) {
      fs.writeFileSync(envPath, content, "utf-8");
      console.log(`[SmartEval] 🔄 Sincronizando API_EXTERNAL_URL con ${tunnelUrl}...`);
      try {
        execSync("docker compose up -d auth", { cwd: rootDir, stdio: "ignore" });
        console.log("[SmartEval] ✓ Contenedor 'supabase-auth' actualizado y enlazado a la URL del túnel.");
      } catch (err) {
        console.warn("[SmartEval] [!] Advertencia al reiniciar auth:", err.message);
      }
    }
  }

  console.log("\n============================================================");
  console.log("       🌐 SMARTEVAL - CLOUDFLARE QUICK TUNNEL ACTIVO         ");
  console.log("============================================================");
  console.log(`\n  URL Pública: \x1b[32m\x1b[1m${tunnelUrl}\x1b[0m\n`);
  console.log("  - Correos de recuperación/confirmación emitirán enlaces con HTTPS válido.");
  console.log("  - Acceso desde celulares/tablets en cualquier red sin advertencias SSL.");
  console.log("  - Permite acceso a cámara (/escaner) y PWA con HTTPS válido.");
  console.log("  - Supabase Studio se mantiene protegido y privado en local:\n    https://studio.localhost o https://localhost:8443");
  console.log("============================================================\n");
}

main();
