#!/usr/bin/env node
/**
 * SmartEval — Inicialización de Esquema y Datos de Base de Datos
 * 
 * Este script espera a que PostgreSQL, Auth y Storage estén completamente listos
 * y ejecuta secuencialmente los scripts declarativos de SmartEval:
 *   1. backend/dev/schema.sql (13 tablas, enums, triggers, pgvector)
 *   2. backend/dev/storage-bucket.sql (bucket material-evaluaciones)
 *   3. backend/dev/rls_policies.sql (políticas RLS)
 *   4. backend/dev/init_admin.sql (cuenta Administrador)
 * 
 * Uso:
 *   node scripts/init-db.mjs
 *   pnpm run db:init
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const schemaSqlPath = path.resolve(rootDir, "backend", "dev", "schema.sql");
const storageSqlPath = path.resolve(rootDir, "backend", "dev", "storage-bucket.sql");
const rlsSqlPath = path.resolve(rootDir, "backend", "dev", "rls_policies.sql");
const initAdminSqlPath = path.resolve(rootDir, "backend", "dev", "init_admin.sql");

console.log("\n============================================================");
console.log("    📦  SMARTEVAL - INICIALIZACIÓN DE LA BASE DE DATOS      ");
console.log("============================================================");

// 1. Validar existencia de archivos SQL
const requiredFiles = [
  { name: "Esquema Principal", path: schemaSqlPath },
  { name: "Bucket Storage", path: storageSqlPath },
  { name: "Políticas RLS", path: rlsSqlPath },
  { name: "Cuenta Administrador", path: initAdminSqlPath },
];

for (const file of requiredFiles) {
  if (!fs.existsSync(file.path)) {
    console.error(`\n[X] Error: No se encontró el archivo ${file.name} en:\n    ${file.path}`);
    process.exit(1);
  }
}

// 2. Esperar a que PostgreSQL esté disponible
console.log("[*] Verificando disponibilidad de PostgreSQL (contenedor 'db')...");
let dbReady = false;
for (let i = 0; i < 60; i++) {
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

if (!dbReady) {
  console.error("\n[X] Error: El contenedor de base de datos ('db') no responde o no está corriendo.");
  console.error("    Inicia los servicios antes de ejecutar la inicialización:");
  console.error("      pnpm run dev:backend\n");
  process.exit(1);
}

// 3. Sincronizar contraseñas de roles internos con el archivo .env activo
const envFile = path.resolve(rootDir, ".env");
if (fs.existsSync(envFile)) {
  const envText = fs.readFileSync(envFile, "utf-8");
  const match = envText.match(/^POSTGRES_PASSWORD=(.+)$/m);
  if (match) {
    const pgPass = match[1].trim();
    try {
      const syncSql = `
        ALTER USER authenticator WITH PASSWORD '${pgPass}';
        ALTER USER pgbouncer WITH PASSWORD '${pgPass}';
        ALTER USER supabase_auth_admin WITH PASSWORD '${pgPass}';
        ALTER USER supabase_functions_admin WITH PASSWORD '${pgPass}';
        ALTER USER supabase_storage_admin WITH PASSWORD '${pgPass}';
        ALTER USER supabase_admin WITH PASSWORD '${pgPass}';
        ALTER USER postgres WITH PASSWORD '${pgPass}';
      `;
      execSync("docker compose exec -T db psql -U supabase_admin -d postgres", {
        cwd: rootDir,
        input: syncSql,
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
      });
    } catch {
      // Ignorar si los roles aún se están creando o no requieren ajuste
    }
  }
}

// 4. Esperar que los esquemas internos de Auth y Storage estén inicializados
console.log("[*] Esperando inicialización de esquemas internos (Auth y Storage)...");
let schemasReady = false;
for (let i = 0; i < 60; i++) {
  try {
    const authCheck = execSync(
      "docker compose exec -T db psql -U postgres -d postgres -t -A -c \"SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users';\"",
      { cwd: rootDir, stdio: ["pipe", "pipe", "pipe"] }
    ).toString().trim();

    const storageCheck = execSync(
      "docker compose exec -T db psql -U postgres -d postgres -t -A -c \"SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'buckets';\"",
      { cwd: rootDir, stdio: ["pipe", "pipe", "pipe"] }
    ).toString().trim();

    if (authCheck === "1" && storageCheck === "1") {
      schemasReady = true;
      break;
    }
  } catch {
    // Contenedores aún arrancando migraciones
  }
  execSync("node -e \"setTimeout(()=>{}, 1000)\"");
}

if (!schemasReady) {
  console.warn("  [!] Aviso: Los contenedores de Auth o Storage tardaron más de lo previsto.");
  console.warn("      Se intentará la aplicación de scripts de todas formas...");
}

// 4. Ejecución secuencial de los scripts SQL
function runSqlFile(label, filePath) {
  console.log(`[*] Aplicando ${label}...`);
  const sql = fs.readFileSync(filePath, "utf-8");
  try {
    execSync("docker compose exec -T db psql -U postgres -d postgres -v ON_ERROR_STOP=1", {
      cwd: rootDir,
      input: sql,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    console.log(`    ✓ ${label} aplicado correctamente.`);
  } catch (error) {
    console.error(`\n[X] Error al aplicar ${label}:`);
    console.error(error.stderr ? error.stderr.toString() : error.message);
    process.exit(1);
  }
}

runSqlFile("Esquema Principal (13 tablas, enums, triggers, pgvector)", schemaSqlPath);
runSqlFile("Bucket y almacenamiento ('material-evaluaciones')", storageSqlPath);
runSqlFile("Políticas RLS de seguridad", rlsSqlPath);

// Determinar correo del administrador desde entorno o .env (fallback a admin@smarteval.cl)
let adminEmail = process.env.ADMIN_EMAIL ? process.env.ADMIN_EMAIL.trim() : null;
if (!adminEmail && fs.existsSync(envFile)) {
  const envText = fs.readFileSync(envFile, "utf-8");
  const matchAdmin = envText.match(/^ADMIN_EMAIL=(.+)$/m);
  if (matchAdmin) {
    adminEmail = matchAdmin[1].trim();
  }
}
if (!adminEmail) {
  adminEmail = "admin@smarteval.cl";
}

// Generar contraseña temporal segura de 16 caracteres criptográficos
const adminPass = crypto.randomBytes(12).toString("base64url").slice(0, 16);

// Ejecutar init_admin.sql con sustitución segura
console.log(`[*] Configurando cuenta de Administrador (${adminEmail})...`);
let adminSql = fs.readFileSync(initAdminSqlPath, "utf-8");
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
  console.log(`    ✓ Cuenta de Administrador aprovisionada con clave temporal.`);
} catch (error) {
  console.error(`\n[X] Error al configurar cuenta de Administrador:`);
  console.error(error.stderr ? error.stderr.toString() : error.message);
  process.exit(1);
}

// 5. Sincronizar tabla de control de migraciones (_schema_migrations)
try {
  const migrationsDir = path.resolve(rootDir, "backend", "dev", "migrations");
  if (fs.existsSync(migrationsDir)) {
    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    const trackingSql = `
      CREATE TABLE IF NOT EXISTS public._schema_migrations (
        id SERIAL PRIMARY KEY,
        version VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
      );
      ${migrationFiles
        .map((f) => `INSERT INTO public._schema_migrations (version) VALUES ('${f}') ON CONFLICT (version) DO NOTHING;`)
        .join("\n")}
    `;

    execSync("docker compose exec -T db psql -U postgres -d postgres", {
      cwd: rootDir,
      input: trackingSql,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    console.log(`    ✓ Registradas ${migrationFiles.length} migraciones base en _schema_migrations.`);
  }
} catch (e) {
  // Ignorar si el registro falla silenciosamente
}

console.log("\n============================================================");
console.log("       ✨  BASE DE DATOS INICIALIZADA EXITOSAMENTE           ");
console.log("============================================================");
console.log(`  Administrador:       \x1b[32m${adminEmail}\x1b[0m`);
console.log(`  Contraseña Temporal: \x1b[33m${adminPass}\x1b[0m`);
console.log("  Rol del Sistema:     \x1b[36mADMIN\x1b[0m");
console.log("  ----------------------------------------------------------");
console.log("  ⚠️  ATENCIÓN: Se requiere validación de correo y cambio");
console.log("      obligatorio de contraseña en el primer inicio de sesión.");
console.log("============================================================\n");
