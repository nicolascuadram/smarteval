#!/usr/bin/env node
/**
 * SmartEval — Inicialización de la Cuenta Administrador
 * 
 * Este script ejecuta de forma segura e idempotente el archivo SQL
 * 'backend/supabase/dev/init_admin.sql' dentro del contenedor de PostgreSQL.
 * 
 * Crea o actualiza:
 *   - auth.users (correo: admin@smarteval.cl)
 *   - auth.identities
 *   - public.tabla_usuario (rol: ADMIN)
 * 
 * Usage:
 *   pnpm run init-admin
 */

import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const sqlPath = path.resolve(rootDir, "backend", "supabase", "dev", "init_admin.sql");

console.log("\n============================================================");
console.log("       👤 SMARTEVAL - INICIALIZACIÓN DE CUENTA ADMIN        ");
console.log("============================================================");

if (!fs.existsSync(sqlPath)) {
  console.error(`\n[X] Error: No se encontró el archivo SQL en: ${sqlPath}`);
  process.exit(1);
}

const sqlContent = fs.readFileSync(sqlPath, "utf-8");

console.log("[*] Verificando estado de la base de datos (contenedor 'db')...");

try {
  // Comprobar si el contenedor db responde a pg_isready
  execSync("docker compose exec -T db pg_isready -U postgres", {
    cwd: rootDir,
    stdio: ["pipe", "pipe", "pipe"],
  });
} catch (error) {
  console.error("\n[X] Error: El contenedor de base de datos ('db') no está listo o no está corriendo.");
  console.error("    Asegúrate de iniciar los servicios primero ejecutando:");
  console.error("      pnpm run dev\n");
  process.exit(1);
}

console.log("[*] Ejecutando script de creación/actualización de Administrador...");

try {
  const result = execSync("docker compose exec -T db psql -U postgres -d postgres", {
    cwd: rootDir,
    input: sqlContent,
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"],
  });

  console.log("\n[+] Cuenta Administrador configurada exitosamente.");
  console.log("\n============================================================");
  console.log("           Credenciales del Administrador SmartEval          ");
  console.log("============================================================");
  console.log("  Correo Electrónico:  \x1b[32madmin@smarteval.cl\x1b[0m");
  console.log("  Contraseña Inicial:  \x1b[33mAdmin1234!\x1b[0m");
  console.log("  Rol del Sistema:     \x1b[36mADMIN\x1b[0m");
  console.log("============================================================");
  console.log("  Inicia sesión en: https://localhost/auth (o en la URL del túnel)");
  console.log("============================================================\n");
} catch (error) {
  console.error("\n[X] Error al ejecutar el script SQL en PostgreSQL:");
  console.error(error.stderr ? error.stderr.toString() : error.message);
  process.exit(1);
}
