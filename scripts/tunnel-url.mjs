#!/usr/bin/env node
import { execSync } from "child_process";

try {
  const output = execSync("docker compose logs tunnel --tail 100", {
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"],
  });

  const matches = output.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g);

  if (matches && matches.length > 0) {
    // Tomamos la última coincidencia por si hubo reinicios
    const tunnelUrl = matches[matches.length - 1];
    console.log("\n============================================================");
    console.log("       🌐 SMARTEVAL - CLOUDFLARE QUICK TUNNEL ACTIVO         ");
    console.log("============================================================");
    console.log(`\n  URL Pública: \x1b[32m\x1b[1m${tunnelUrl}\x1b[0m\n`);
    console.log("  - Acceso desde celulares/tablets en cualquier red.");
    console.log("  - Permite acceso a cámara (/escaner) y PWA con HTTPS válido.");
    console.log("  - Supabase Studio se mantiene protegido y privado en local:\n    https://studio.localhost");
    console.log("============================================================\n");
  } else {
    console.log("\n[!] No se encontró ninguna URL de túnel en los logs recientes.");
    console.log("    Asegúrate de haber iniciado el servicio con: pnpm run tunnel\n");
  }
} catch (error) {
  console.error("\n[X] Error al consultar los logs del contenedor de túnel:");
  console.error("    ¿Docker está corriendo y el túnel está iniciado? (pnpm run tunnel)\n");
}
