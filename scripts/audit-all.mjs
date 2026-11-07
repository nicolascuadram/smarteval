#!/usr/bin/env node
/**
 * SmartEval — Suite Integral de Auditoría de Seguridad y Hardening
 * 
 * Ejecuta y consolida los análisis de seguridad del proyecto:
 * 1. Auditoría de Base de Datos y Políticas RLS (PostgreSQL / Supabase)
 * 2. Escaneo de Secretos y Credenciales Expuestas en Git
 * 3. SAST de Python / FastAPI con Bandit (Análisis estático de código)
 * 4. SCA de Dependencias Python con pip-audit (CVEs en PyPA)
 * 5. SCA de Dependencias Frontend con pnpm audit (CVEs en ecosistema Node/Astro)
 * 
 * Uso:
 *   pnpm run audit
 *   node scripts/audit-all.mjs
 */

import { spawnSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

console.log("\n============================================================");
console.log("   🛡️   SMARTEVAL - SUITE INTEGRAL DE AUDITORÍA Y HARDENING  ");
console.log("============================================================\n");

const results = [];

function runCheck(name, cmdLine, options = {}) {
  console.log(`\n▶ Ejecutando: ${name}...`);
  const start = Date.now();
  const res = spawnSync(cmdLine, {
    cwd: rootDir,
    stdio: "inherit",
    shell: true,
    ...options
  });
  const duration = ((Date.now() - start) / 1000).toFixed(1);
  const passed = res.status === 0;
  results.push({ name, passed, exitCode: res.status, duration });
  return passed;
}

// 1. Auditoría de Base de Datos
runCheck("Auditoría de Base de Datos y RLS", "node scripts/audit-db-security.mjs");

// 2. Auditoría de Secretos
runCheck("Escaneo de Secretos y Credenciales", "node scripts/audit-secrets.mjs");

// 3. Bandit (Python SAST)
runCheck("SAST Python (Bandit)", "python -m bandit -r ai-service -ll");

// 4. pip-audit (Python SCA)
runCheck("SCA Python (pip-audit)", "python -m pip_audit -r ai-service/requirements.txt");

// 5. pnpm audit (Frontend SCA)
runCheck("SCA Frontend (pnpm audit)", "pnpm audit");

// Resumen Final
console.log("\n============================================================");
console.log("              📊   RESUMEN DE LA AUDITORÍA                  ");
console.log("============================================================\n");

results.forEach(r => {
  const icon = r.passed ? "✅ PASS" : "❌ FAIL / VULNERABILIDADES DETECTADAS";
  console.log(` - ${r.name.padEnd(35)} : ${icon} (${r.duration}s)`);
});

const anyFailed = results.some(r => !r.passed);
console.log("\n" + (anyFailed 
  ? "⚠️ Se encontraron vulnerabilidades o alertas de seguridad que requieren remediación." 
  : "🎉 Todos los chequeos de seguridad pasaron satisfactoriamente."));

if (anyFailed) {
  process.exitCode = 1;
}
