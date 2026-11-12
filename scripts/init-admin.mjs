#!/usr/bin/env node
/**
 * SmartEval — Inicialización de la Cuenta Administrador
 * 
 * Este script lee la variable ADMIN_EMAIL desde el archivo '.env',
 * genera una contraseña temporal criptográfica aleatoria de 16 caracteres,
 * y ejecuta 'backend/dev/init_admin.sql' dentro del contenedor de PostgreSQL.
 * 
 * Crea o actualiza:
 *   - auth.users (con el correo configurado en ADMIN_EMAIL)
 *   - auth.identities
 *   - public.tabla_usuario (rol: ADMIN, requiere_cambio_clave: TRUE)
 * 
 * Usage:
 *   pnpm run init-admin
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const envFile = path.resolve(rootDir, ".env");
const sqlPath = path.resolve(rootDir, "backend", "dev", "init_admin.sql");

console.log("\n============================================================");
console.log("       👤 SMARTEVAL - INICIALIZACIÓN DE CUENTA ADMIN        ");
console.log("============================================================");

// 1. Validar existencia del archivo .env
if (!fs.existsSync(envFile)) {
  console.error("\n[X] Error: No se encontró el archivo '.env' en la raíz del proyecto.");
  console.error("    Primero debes ejecutar la configuración inicial del sistema:");
  console.error("      \x1b[33mpnpm run setup\x1b[0m\n");
  process.exit(1);
}

// 2. Extraer y validar ADMIN_EMAIL desde .env
const envText = fs.readFileSync(envFile, "utf-8");
const matchAdmin = envText.match(/^ADMIN_EMAIL=(.+)$/m);
const adminEmail = matchAdmin ? matchAdmin[1].trim() : (process.env.ADMIN_EMAIL ? process.env.ADMIN_EMAIL.trim() : null);

if (!adminEmail) {
  console.error("\n[X] Error: No se encontró la variable 'ADMIN_EMAIL' configurada en '.env'.");
  console.error("    Por favor abre tu archivo '.env' y define la dirección del Administrador.");
  console.error("    Ejemplo:");
  console.error("      ADMIN_EMAIL=admin@smarteval.cl\n");
  process.exit(1);
}

const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
if (!emailRegex.test(adminEmail)) {
  console.error(`\n[X] Error: La dirección de correo '${adminEmail}' no tiene un formato válido (RFC 5322).`);
  console.error("    Por favor corrige 'ADMIN_EMAIL' en tu archivo '.env' antes de continuar.\n");
  process.exit(1);
}

// 3. Validar existencia de init_admin.sql
if (!fs.existsSync(sqlPath)) {
  console.error(`\n[X] Error: No se encontró el archivo SQL en: ${sqlPath}`);
  process.exit(1);
}

// 4. Comprobar que PostgreSQL esté listo en el contenedor 'db'
console.log("[*] Verificando estado del contenedor de base de datos ('db')...");
let dbReady = false;
try {
  execSync("docker compose exec -T db pg_isready -U postgres", {
    cwd: rootDir,
    stdio: ["pipe", "pipe", "pipe"],
  });
  dbReady = true;
} catch {
  console.log("[*] Contenedor 'db' inactivo. Intentando iniciar servicio de base de datos...");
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
  } catch (e) {
    dbReady = false;
  }
}

if (!dbReady) {
  console.error("\n[X] Error: El contenedor de base de datos ('db') no responde o no está corriendo.");
  console.error("    Asegúrate de iniciar los servicios primero ejecutando:");
  console.error("      docker compose up -d db\n");
  process.exit(1);
}

// 5. Generar contraseña temporal criptográfica aleatoria de 16 caracteres
const adminPass = crypto.randomBytes(12).toString("base64url").slice(0, 16);

// 6. Preparar y ejecutar script SQL con sustitución segura
console.log(`[*] Aprovisionando cuenta de Administrador para: \x1b[36m${adminEmail}\x1b[0m...`);
let adminSql = fs.readFileSync(sqlPath, "utf-8");
adminSql = adminSql
  .replaceAll("{{ADMIN_EMAIL}}", adminEmail)
  .replaceAll("{{ADMIN_PASS}}", adminPass);

try {
  execSync("docker compose exec -T db psql -U postgres -d postgres -v ON_ERROR_STOP=1", {
    cwd: rootDir,
    input: adminSql,
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"],
  });

  console.log("\n============================================================");
  console.log("    👤 CUENTA DE ADMINISTRADOR CONFIGURADA EXITOSAMENTE     ");
  console.log("============================================================");
  console.log(`  Correo Electrónico:  \x1b[32m${adminEmail}\x1b[0m`);
  console.log(`  Contraseña Temporal: \x1b[33m${adminPass}\x1b[0m`);
  console.log("  Rol del Sistema:     \x1b[36mADMIN\x1b[0m");
  console.log("  ----------------------------------------------------------");
  console.log("  ⚠️  ATENCIÓN: Por motivos de seguridad, en el primer inicio");
  console.log("      de sesión se exigirá validar tu correo y cambiar la clave");
  console.log("      por una contraseña robusta de al menos 12 caracteres.");
  console.log("============================================================\n");
} catch (error) {
  console.error("\n[X] Error al aprovisionar la cuenta de Administrador en PostgreSQL:");
  console.error(error.stderr ? error.stderr.toString() : error.message);
  process.exit(1);
}
