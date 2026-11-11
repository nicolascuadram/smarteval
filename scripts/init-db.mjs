#!/usr/bin/env node
/**
 * SmartEval — Inicialización de Esquema y Datos de Base de Datos
 * 
 * Este script espera a que PostgreSQL, Auth y Storage estén completamente listos
 * y ejecuta secuencialmente los scripts declarativos de SmartEval:
 *   1. backend/dev/schema.sql (13 tablas, enums, triggers, pgvector)
 *   2. backend/dev/storage-bucket.sql (bucket material-evaluaciones)
 *   3. backend/dev/rls_policies.sql (políticas RLS)
 * 
 * La creación de la cuenta de Administrador se realiza por separado mediante:
 *   pnpm run init-admin
 * 
 * Uso:
 *   node scripts/init-db.mjs
 *   pnpm run db:init
 */

import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const schemaSqlPath = path.resolve(rootDir, "backend", "dev", "schema.sql");
const storageSqlPath = path.resolve(rootDir, "backend", "dev", "storage-bucket.sql");
const rlsSqlPath = path.resolve(rootDir, "backend", "dev", "rls_policies.sql");

console.log("\n============================================================");
console.log("    📦  SMARTEVAL - INICIALIZACIÓN DE LA BASE DE DATOS      ");
console.log("============================================================");

// 1. Validar existencia de archivos SQL
const requiredFiles = [
  { name: "Esquema Principal", path: schemaSqlPath },
  { name: "Bucket Storage", path: storageSqlPath },
  { name: "Políticas RLS", path: rlsSqlPath },
];

for (const file of requiredFiles) {
  if (!fs.existsSync(file.path)) {
    console.error(`\n[X] Error: No se encontró el archivo ${file.name} en:\n    ${file.path}`);
    process.exit(1);
  }
}

// 2. Esperar a que PostgreSQL esté disponible
console.log("[*] Esperando a que el contenedor de base de datos ('db') esté listo...");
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
  console.error("    Asegúrate de iniciar los servicios primero ejecutando:");
  console.error("      docker compose up -d db kong auth storage rest\n");
  process.exit(1);
}
console.log("    ✓ PostgreSQL está listo para aceptar conexiones.");

// Sincronizar contraseñas de roles internos si POSTGRES_PASSWORD fue personalizada
const envFile = path.resolve(rootDir, ".env");
if (fs.existsSync(envFile)) {
  const envContent = fs.readFileSync(envFile, "utf-8");
  const match = envContent.match(/^POSTGRES_PASSWORD=(.+)$/m);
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

// 3. Esperar a que Supabase Auth y Storage hayan creado sus esquemas base
console.log("[*] Verificando esquemas del sistema (Auth y Storage)...");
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
} else {
  console.log("    ✓ Esquemas 'auth' y 'storage' disponibles.");
}

// 4. Aplicar archivos SQL secuencialmente
console.log("\n[*] Aplicando estructura declarativa a PostgreSQL...");

function runSqlFile(label, filePath) {
  console.log(`  -> Aplicando ${label}...`);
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
      ALTER TABLE public._schema_migrations ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON public._schema_migrations FROM anon, authenticated;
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
console.log("  Esquema, tablas, almacenamiento y políticas aplicadas.");
console.log("  ⚠️  Para inicializar la cuenta de Administrador, ejecuta:");
console.log("      \x1b[33mpnpm run init-admin\x1b[0m");
console.log("============================================================\n");
