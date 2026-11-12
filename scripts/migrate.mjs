#!/usr/bin/env node
/**
 * SmartEval — Ejecutor de Migraciones Incrementales
 * 
 * Este script aplica de forma segura las migraciones incrementales pendientes
 * ('backend/dev/migrations/*.sql') en el contenedor de base de datos PostgreSQL,
 * registrando cada ejecución en la tabla de control 'public._schema_migrations'
 * sin reiniciar ni destruir los datos de desarrollo.
 * 
 * Uso:
 *   node scripts/migrate.mjs              # Aplica todas las migraciones pendientes
 *   pnpm run db:migrate                   # Alias vía pnpm
 *   pnpm run db:migrate --status          # Muestra el estado de cada migración
 *   pnpm run db:migrate --file 018_archivo_destacado.sql # Aplica un archivo específico
 *   pnpm run db:migrate --baseline        # Marca todas las migraciones actuales como aplicadas
 */

import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const migrationsDir = path.resolve(rootDir, "backend", "dev", "migrations");

const args = process.argv.slice(2);
const isStatusMode = args.includes("--status") || args.includes("-s");
const isBaselineMode = args.includes("--baseline");
const fileArgIndex = args.findIndex((a) => a === "--file" || a === "-f");
const targetFile = fileArgIndex !== -1 && args[fileArgIndex + 1] ? args[fileArgIndex + 1].trim() : null;

console.log("\n============================================================");
console.log("     🚀  SMARTEVAL - MIGRACIONES INCREMENTALES (POSTGRES)   ");
console.log("============================================================\n");

// 1. Validar directorio de migraciones
if (!fs.existsSync(migrationsDir)) {
  console.error(`[X] Error: No se encontró el directorio de migraciones en: ${migrationsDir}`);
  process.exit(1);
}

// 2. Verificar disponibilidad de PostgreSQL
console.log("[*] Verificando disponibilidad de PostgreSQL (contenedor 'db')...");
try {
  execSync("docker compose exec -T db pg_isready -U postgres", {
    cwd: rootDir,
    stdio: ["pipe", "pipe", "pipe"],
  });
  console.log("    ✓ PostgreSQL está listo.");
} catch {
  console.error("\n[X] Error: El contenedor de base de datos ('db') no responde o no está corriendo.");
  console.error("    Inicia los servicios antes de ejecutar las migraciones:");
  console.error("      pnpm run dev:backend\n");
  process.exit(1);
}

// Helper para ejecutar SQL con docker compose
function runPsql(sql, errorStop = true) {
  const flags = errorStop ? "-v ON_ERROR_STOP=1" : "";
  return execSync(`docker compose exec -T db psql -U postgres -d postgres ${flags}`, {
    cwd: rootDir,
    input: sql,
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"],
  });
}

function queryPsql(sql) {
  return execSync(`docker compose exec -T db psql -U postgres -d postgres -t -A -c "${sql}"`, {
    cwd: rootDir,
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"],
  }).trim();
}

// 3. Crear tabla de control si no existe
const initTrackingSql = `
  CREATE TABLE IF NOT EXISTS public._schema_migrations (
    id SERIAL PRIMARY KEY,
    version VARCHAR(255) NOT NULL UNIQUE,
    applied_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
  );
  ALTER TABLE public._schema_migrations ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON public._schema_migrations FROM anon, authenticated;
`;
runPsql(initTrackingSql);

// 4. Leer archivos de migración disponibles
const migrationFiles = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));

if (migrationFiles.length === 0) {
  console.log("  ℹ️  No hay archivos de migración en backend/dev/migrations/");
  process.exit(0);
}

// 5. Consultar migraciones ya aplicadas
const appliedRaw = queryPsql("SELECT version FROM public._schema_migrations;");
let appliedSet = new Set(appliedRaw ? appliedRaw.split("\n").map((s) => s.trim()).filter(Boolean) : []);

// 6. Detección de Línea Base (Baseline) para bases de datos existentes sin tracking previo
if (appliedSet.size === 0 && !isBaselineMode) {
  console.log("[*] Primera ejecución del sistema de migraciones. Evaluando estado de la base de datos...");
  try {
    // Si existe tabla_docente_autorizado, migraciones 002 a 017 ya formaban parte del esquema
    const hasDocenteAutorizado = queryPsql(
      "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'tabla_docente_autorizado';"
    ) === "1";

    if (hasDocenteAutorizado) {
      console.log("    ℹ️  Base de datos existente detectada con esquema previo (migraciones 002 a 017).");
      const baselineMigrations = migrationFiles.filter((f) => {
        const num = parseInt(f.slice(0, 3), 10);
        return !isNaN(num) && num <= 17;
      });

      for (const m of baselineMigrations) {
        runPsql(`INSERT INTO public._schema_migrations (version) VALUES ('${m}') ON CONFLICT (version) DO NOTHING;`);
        appliedSet.add(m);
      }
      console.log(`    ✓ Marcadas ${baselineMigrations.length} migraciones históricas como base.`);

      // Comprobar si columna es_destacado ya fue aplicada previamente (migración 018)
      const hasEsDestacado = queryPsql(
        "SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tabla_archivo' AND column_name = 'es_destacado';"
      ) === "1";

      if (hasEsDestacado) {
        const mig18 = migrationFiles.find((f) => f.startsWith("018_"));
        if (mig18) {
          runPsql(`INSERT INTO public._schema_migrations (version) VALUES ('${mig18}') ON CONFLICT (version) DO NOTHING;`);
          appliedSet.add(mig18);
          console.log(`    ✓ Migración 018 ya aplicada previamente.`);
        }
      }
    }
  } catch (err) {
    console.warn("  [!] Aviso durante baseline check:", err.message);
  }
}

// Modo Baseline manual
if (isBaselineMode) {
  console.log("[*] Marcando todas las migraciones como aplicadas (--baseline)...");
  for (const file of migrationFiles) {
    runPsql(`INSERT INTO public._schema_migrations (version) VALUES ('${file}') ON CONFLICT (version) DO NOTHING;`);
    appliedSet.add(file);
  }
  console.log(`    ✓ ${migrationFiles.length} migraciones registradas como aplicadas.`);
  process.exit(0);
}

// Modo Estado
if (isStatusMode) {
  console.log("📋 Estado actual de las migraciones:\n");
  for (const file of migrationFiles) {
    const isApplied = appliedSet.has(file);
    const badge = isApplied ? "\x1b[32m[✓] APLICADA \x1b[0m" : "\x1b[33m[ ] PENDIENTE\x1b[0m";
    console.log(`  ${badge}  ${file}`);
  }
  console.log(`\n  Total: ${appliedSet.size} de ${migrationFiles.length} migraciones aplicadas.\n`);
  process.exit(0);
}

// 7. Aplicar migraciones
let toRun = [];
if (targetFile) {
  if (!fs.existsSync(path.resolve(migrationsDir, targetFile))) {
    console.error(`[X] Error: Archivo de migración no encontrado: ${targetFile}`);
    process.exit(1);
  }
  toRun = [targetFile];
} else {
  toRun = migrationFiles.filter((f) => !appliedSet.has(f));
}

if (toRun.length === 0) {
  console.log("✨ Todas las migraciones están al día. No hay cambios pendientes.");
  console.log(`   (Total de migraciones registradas: ${appliedSet.size})\n`);
  process.exit(0);
}

console.log(`[*] Se aplicarán ${toRun.length} migración(es) pendiente(s):\n`);

for (const file of toRun) {
  const filePath = path.resolve(migrationsDir, file);
  console.log(`  [+] Aplicando: \x1b[36m${file}\x1b[0m...`);
  const sql = fs.readFileSync(filePath, "utf-8");

  try {
    runPsql(sql, true);
    runPsql(`INSERT INTO public._schema_migrations (version) VALUES ('${file}') ON CONFLICT (version) DO NOTHING;`);
    appliedSet.add(file);
    console.log(`      \x1b[32m✓ Exitosa.\x1b[0m`);
  } catch (error) {
    console.error(`\n[X] Error crítico al aplicar migración: ${file}`);
    console.error(error.stderr ? error.stderr.toString() : error.message);
    console.error("\nSe detuvo el proceso. Corrige el archivo antes de continuar.\n");
    process.exit(1);
  }
}

console.log("\n============================================================");
console.log("     🎉  MIGRACIONES APLICADAS SATISFACTORIAMENTE           ");
console.log("============================================================\n");
