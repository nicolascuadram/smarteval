#!/usr/bin/env node
/**
 * SmartEval — Verificación Pre-Vuelo de Existencia de Cuenta Administrador
 * 
 * Este script se ejecuta antes de 'pnpm run dev', 'pnpm run prod' o 'pnpm run tunnel'.
 * Comprueba que la base de datos cuente con al menos un usuario registrado con rol 'ADMIN'.
 * Si no existe, finaliza inmediatamente con código 1 indicando que debe ejecutarse 'pnpm run init-admin'.
 */

import { execSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

try {
  // 1. Asegurar que el contenedor de base de datos ('db') responda
  let dbReady = false;
  try {
    execSync("docker compose exec -T db pg_isready -U postgres", {
      cwd: rootDir,
      stdio: ["pipe", "pipe", "pipe"],
    });
    dbReady = true;
  } catch {
    // Si el contenedor no está corriendo, levantarlo en segundo plano
    try {
      execSync("docker compose up -d db", {
        cwd: rootDir,
        stdio: ["pipe", "pipe", "pipe"],
      });
      for (let i = 0; i < 30; i++) {
        try {
          execSync("docker compose exec -T db pg_isready -U postgres", {
            cwd: rootDir,
            stdio: ["pipe", "pipe", "pipe"],
          });
          dbReady = true;
          break;
        } catch {
          execSync("node -e \"setTimeout(()=>{}, 1000)\"");
        }
      }
    } catch {
      dbReady = false;
    }
  }

  if (!dbReady) {
    console.error("\n[X] Error: No fue posible verificar la base de datos (contenedor 'db').");
    console.error("    Asegúrate de que Docker esté en ejecución y los contenedores inicien correctamente.\n");
    process.exit(1);
  }

  // 2. Consultar si existe al menos un usuario con rol 'ADMIN' en tabla_usuario
  const checkSql = "SELECT COUNT(*) FROM public.tabla_usuario WHERE rol = 'ADMIN';";
  const result = execSync(`docker compose exec -T db psql -U postgres -d postgres -t -A -c "${checkSql}"`, {
    cwd: rootDir,
    stdio: ["pipe", "pipe", "pipe"],
  }).toString().trim();

  const adminCount = parseInt(result, 10);

  if (isNaN(adminCount) || adminCount === 0) {
    console.error("\n============================================================");
    console.error("  ❌ ERROR: CUENTA DE ADMINISTRADOR NO INICIALIZADA         ");
    console.error("============================================================");
    console.error("  No se encontró ninguna cuenta con rol 'ADMIN' en la base de datos.");
    console.error("\n  Para poder iniciar la plataforma, debes completar los siguientes pasos:\n");
    console.error("  1. Abre tu archivo '.env' y define la variable 'ADMIN_EMAIL':");
    console.error("       ADMIN_EMAIL=tu-correo@dominio.cl\n");
    console.error("  2. Inicializa la cuenta del administrador ejecutando:");
    console.error("       \x1b[33mpnpm run init-admin\x1b[0m\n");
    console.error("============================================================\n");
    process.exit(1);
  }

  // Administrador verificado exitosamente
  process.exit(0);
} catch (error) {
  console.error("\n[X] Error durante la comprobación pre-vuelo del Administrador:");
  console.error(error.stderr ? error.stderr.toString() : error.message);
  process.exit(1);
}
