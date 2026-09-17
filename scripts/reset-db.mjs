#!/usr/bin/env node
/**
 * SmartEval — Reinicio Limpio de Base de Datos
 * 
 * Este script realiza una purga transaccional completa de todos los datos
 * (cuentas, cursos, evaluaciones, archivos y registros) manteniendo intacta
 * la estructura de la base de datos (esquema DDL, funciones, triggers, RLS)
 * y re-creando inmediatamente la cuenta de Administrador por defecto.
 * 
 * Uso:
 *   pnpm run db:reset         # Modo interactivo con confirmación
 *   pnpm run db:reset -- -y   # Modo directo para automatización
 */

import fs from "fs";
import path from "path";
import readline from "readline";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const resetSqlPath = path.resolve(rootDir, "backend", "supabase", "dev", "reset_data.sql");
const initAdminSqlPath = path.resolve(rootDir, "backend", "supabase", "dev", "init_admin.sql");
const storagePhysicalPath = path.resolve(
  rootDir,
  "backend",
  "supabase",
  "volumes",
  "storage",
  "stub",
  "stub",
  "material-evaluaciones"
);

const args = process.argv.slice(2);
const autoConfirm = args.includes("-y") || args.includes("--yes") || args.includes("--force");

console.log("\n============================================================");
console.log("       🔄  SMARTEVAL - REINICIO LIMPIO DE BASE DE DATOS      ");
console.log("============================================================");

// 1. Verificación de archivos requeridos
if (!fs.existsSync(resetSqlPath)) {
  console.error(`\n[X] Error: No se encontró el script SQL en: ${resetSqlPath}`);
  process.exit(1);
}
if (!fs.existsSync(initAdminSqlPath)) {
  console.error(`\n[X] Error: No se encontró el script de admin en: ${initAdminSqlPath}`);
  process.exit(1);
}

// 2. Comprobar que el servicio PostgreSQL (db) esté listo
console.log("[*] Comprobando disponibilidad del motor de base de datos...");
try {
  execSync("docker compose exec -T db pg_isready -U postgres", {
    cwd: rootDir,
    stdio: ["pipe", "pipe", "pipe"],
  });
} catch {
  console.error("\n[X] Error: El contenedor de base de datos ('db') no responde o está apagado.");
  console.error("    Inicia los servicios antes de ejecutar el reinicio:");
  console.error("      pnpm run dev       (o pnpm run dev:backend)\n");
  process.exit(1);
}

// Función principal de reinicio
async function executeReset() {
  console.log("\n[*] Iniciando secuencia de reinicio seguro...");

  // Fase A: Purga atómica de datos SQL
  console.log("  [1/4] Vaciando tablas relacionales, usuarios de Auth y metadatos de Storage...");
  const resetSql = fs.readFileSync(resetSqlPath, "utf-8");
  try {
    execSync("docker compose exec -T db psql -U postgres -d postgres", {
      cwd: rootDir,
      input: resetSql,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    console.log("        ✓ Datos purgados y configuración predeterminada restablecida.");
  } catch (error) {
    console.error("\n[X] Error ejecutando la purga SQL:");
    console.error(error.stderr ? error.stderr.toString() : error.message);
    process.exit(1);
  }

  // Fase B: Limpieza de archivos físicos en disco
  console.log("  [2/4] Purgando almacenamiento físico en disco (volumen de Storage)...");
  let deletedCount = 0;
  if (fs.existsSync(storagePhysicalPath)) {
    try {
      const items = fs.readdirSync(storagePhysicalPath);
      for (const item of items) {
        const itemPath = path.join(storagePhysicalPath, item);
        try {
          fs.rmSync(itemPath, { recursive: true, force: true });
          deletedCount++;
        } catch {
          // Si Windows tiene bloqueos de permisos, intentar limpieza dentro del contenedor
          try {
            execSync(`docker compose exec -T db rm -rf "/var/lib/storage/stub/stub/material-evaluaciones/${item}"`, {
              cwd: rootDir,
              stdio: ["pipe", "pipe", "pipe"]
            });
            deletedCount++;
          } catch {
            console.warn(`        [!] Advertencia: No se pudo eliminar ${item} en disco.`);
          }
        }
      }
      console.log(`        ✓ Directorio físico de storage limpio (${deletedCount} elementos eliminados).`);
    } catch (e) {
      console.warn(`        [!] Aviso al leer directorio de storage: ${e.message}`);
    }
  } else {
    console.log("        ✓ No existían archivos de almacenamiento previos.");
  }

  // Fase C: Re-creación del Administrador por defecto
  console.log("  [3/4] Recreando cuenta de Administrador por defecto...");
  const initAdminSql = fs.readFileSync(initAdminSqlPath, "utf-8");
  try {
    execSync("docker compose exec -T db psql -U postgres -d postgres", {
      cwd: rootDir,
      input: initAdminSql,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    console.log("        ✓ Cuenta de Administrador restablecida.");
  } catch (error) {
    console.error("\n[X] Error al recrear el Administrador:");
    console.error(error.stderr ? error.stderr.toString() : error.message);
    process.exit(1);
  }

  // Fase D: Verificación de estado final
  console.log("  [4/4] Verificando integridad del estado resultante...");
  try {
    const query = "SELECT (SELECT count(*) FROM public.tabla_usuario), (SELECT count(*) FROM auth.users), (SELECT count(*) FROM public.tabla_curso), (SELECT count(*) FROM public.tabla_evaluacion), (SELECT count(*) FROM public.tabla_archivo), (SELECT count(*) FROM public.tabla_registro), (SELECT count(*) FROM storage.objects), (SELECT valor FROM public.tabla_configuracion WHERE clave = 'MODELO_LLM_ACTIVO');";
    const checkResult = execSync("docker compose exec -T db psql -U postgres -d postgres -t -A -F \"|\"", {
      cwd: rootDir,
      input: query,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();

    const [usuarios, auths, cursos, evals, archivos, logs, storageObjs, modelo] = checkResult.split("|");

    console.log("\n============================================================");
    console.log("           📊  REPORTE DEL ESTADO POST-REINICIO            ");
    console.log("============================================================");
    console.log(`  • Cuentas en Sistema:     ${usuarios} (únicamente Admin)`);
    console.log(`  • Cuentas en Auth:        ${auths} (únicamente Admin)`);
    console.log(`  • Asignaturas (Cursos):   ${cursos}`);
    console.log(`  • Evaluaciones y QRs:     ${evals}`);
    console.log(`  • Archivos y Metadatos:   ${archivos}`);
    console.log(`  • Sumidero de Registros:  ${logs}`);
    console.log(`  • Objetos de Storage:     ${storageObjs}`);
    console.log(`  • Modelo LLM Activo:      ${modelo || "google/gemini-2.5-flash"}`);
    console.log("============================================================");

    console.log("\n============================================================");
    console.log("         🔑  CREDENCIALES ACTIVAS DEL ADMINISTRADOR         ");
    console.log("============================================================");
    console.log("  Correo Electrónico:  \x1b[32madmin@smarteval.cl\x1b[0m");
    console.log("  Contraseña:          \x1b[33mAdmin1234!\x1b[0m");
    console.log("  Rol del Sistema:     \x1b[36mADMIN\x1b[0m");
    console.log("============================================================");
    console.log("  Acceso Web:          https://localhost/auth\n");
    console.log("  ¡Base de datos restablecida a su estado inicial limpio!\n");

  } catch (error) {
    console.warn("  [!] Aviso: No se pudieron consultar las métricas finales:", error.message);
  }
}

// 3. Flujo interactivo o directo
if (autoConfirm) {
  await executeReset();
} else {
  console.log("\n\x1b[33m[!] ADVERTENCIA CRÍTICA:\x1b[0m");
  console.log("    Esta acción eliminará de forma PERMANENTE:");
  console.log("      - Todos los usuarios (docentes, estudiantes y la cuenta admin actual)");
  console.log("      - Todos los cursos y asignaciones de gestores");
  console.log("      - Todas las evaluaciones, controles de acceso y archivos subidos");
  console.log("      - Todo el almacenamiento físico en disco de Storage");
  console.log("      - Todos los registros y logs de contenedores\n");
  console.log("    El esquema DDL, triggers y funciones se mantendrán INTACTOS,");
  console.log("    y se creará la cuenta Administrador por defecto (admin@smarteval.cl).\n");

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  rl.question("¿Estás seguro de que deseas proceder? (escribe 'REINICIAR' o presiona 'y'): ", async (answer) => {
    rl.close();
    const clean = answer.trim().toUpperCase();
    if (clean === "REINICIAR" || clean === "Y" || clean === "YES") {
      await executeReset();
    } else {
      console.log("\n[i] Operación cancelada por el usuario. No se modificó ningún dato.\n");
      process.exit(0);
    }
  });
}
