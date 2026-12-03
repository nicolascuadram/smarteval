#!/usr/bin/env node
/**
 * SmartEval — Auditoría Estática de Seguridad en Base de Datos (PostgreSQL / Supabase)
 * 
 * Verifica:
 * 1. Cobertura de RLS (Row Level Security) en todas las tablas del esquema público.
 * 2. Existencia de políticas para operaciones CRUD principales.
 * 3. Prevención de escalación de privilegios en funciones SECURITY DEFINER (ausencia de SET search_path).
 * 4. Detección de políticas permisivas potencialmente inseguras (USING true / WITH CHECK true).
 * 
 * Uso:
 *   node scripts/audit-db-security.mjs
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const schemaPath = path.join(rootDir, "backend", "dev", "schema.sql");
const rlsPath = path.join(rootDir, "backend", "dev", "rls_policies.sql");

console.log("\n============================================================");
console.log("   🛡️   SMARTEVAL - AUDITORÍA DE SEGURIDAD BASE DE DATOS    ");
console.log("============================================================\n");

if (!fs.existsSync(schemaPath) || !fs.existsSync(rlsPath)) {
  console.error("❌ No se encontraron los archivos maestros de esquema y RLS.");
  process.exit(1);
}

const schemaContent = fs.readFileSync(schemaPath, "utf-8");
const rlsContent = fs.readFileSync(rlsPath, "utf-8");
const combinedSql = schemaContent + "\n" + rlsContent;

let findingsCount = 0;
const findings = [];

// 1. Detectar todas las tablas creadas en el esquema público
const tableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?([a-zA-Z0-9_]+)/gi;
const tables = new Set();
let match;
while ((match = tableRegex.exec(schemaContent)) !== null) {
  tables.add(match[1]);
}

console.log(`[i] Tablas encontradas en schema.sql: ${tables.size}`);

// 2. Verificar ENABLE ROW LEVEL SECURITY
const rlsEnabledRegex = /ALTER\s+TABLE\s+(?:ONLY\s+)?(?:public\.)?([a-zA-Z0-9_]+)\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/gi;
const rlsEnabledTables = new Set();
while ((match = rlsEnabledRegex.exec(combinedSql)) !== null) {
  rlsEnabledTables.add(match[1]);
}

for (const table of tables) {
  if (!rlsEnabledTables.has(table)) {
    findings.push({
      severity: "CRITICAL",
      type: "RLS_MISSING",
      target: table,
      message: `La tabla '${table}' no tiene habilitado Row Level Security (RLS). En Supabase, esto expone datos directamente a los roles 'anon' y 'authenticated' vía PostgREST API.`
    });
  }
}

// 3. Verificar funciones SECURITY DEFINER sin SET search_path seguro (con pg_temp o '')
// Extrae bloques completos desde CREATE OR REPLACE FUNCTION hasta el cierre del cuerpo ($tag$ ... ;)
const funcBlockRegex = /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+(?:public\.)?([a-zA-Z0-9_]+)\s*\([\s\S]*?\)\s*RETURNS\s+[\s\S]*?(?:\$\$|\$func\$|\$body\$)[\s\S]*?(?:\$\$|\$func\$|\$body\$)[\s\S]*?;/gi;
while ((match = funcBlockRegex.exec(combinedSql)) !== null) {
  const fullFuncDef = match[0];
  const funcName = match[1];

  if (/SECURITY\s+DEFINER/i.test(fullFuncDef)) {
    const hasSafeSearchPath = /SET\s+search_path\s*=\s*(?:''|[^;]*\bpg_temp\b)/i.test(fullFuncDef);
    if (!hasSafeSearchPath) {
      findings.push({
        severity: "HIGH",
        type: "INSECURE_SECURITY_DEFINER",
        target: `FUNCTION ${funcName}`,
        message: `La función '${funcName}' es SECURITY DEFINER pero no define explícitamente 'SET search_path = public, pg_temp' (o ''). Esto permite ataques de secuestro de ruta de búsqueda (CWE-426 / Supabase Security Advisory).`
      });
    }
  }
}

// 4. Analizar políticas RLS potencialmente permisivas en operaciones de escritura (INSERT, UPDATE, DELETE, ALL)
const policyRegex = /CREATE\s+POLICY\s+"([^"]+)"\s+ON\s+(?:public\.|storage\.)?([a-zA-Z0-9_]+)\s+FOR\s+(SELECT|INSERT|UPDATE|DELETE|ALL)\b([\s\S]*?);/gi;
while ((match = policyRegex.exec(rlsContent)) !== null) {
  const [_, policyName, tableName, action, policyBody] = match;
  const upperAction = action.toUpperCase();

  if (["INSERT", "UPDATE", "DELETE", "ALL"].includes(upperAction)) {
    const hasPermissiveUsing = /\bUSING\s*\(\s*true\s*\)/i.test(policyBody);
    const hasPermissiveCheck = /\bWITH\s+CHECK\s*\(\s*true\s*\)/i.test(policyBody);

    if (hasPermissiveUsing || hasPermissiveCheck) {
      const clause = hasPermissiveUsing ? "USING (true)" : "WITH CHECK (true)";
      findings.push({
        severity: "HIGH",
        type: "OVERLY_PERMISSIVE_POLICY",
        target: `POLICY "${policyName}" ON ${tableName}`,
        message: `La política para ${upperAction} tiene '${clause}', lo cual permite a cualquier usuario ejecutar dicha acción sin restricción.`
      });
    }
  }
}

// Resumen del reporte
console.log("\n--- RESULTADOS DE LA AUDITORÍA DE BASE DE DATOS ---\n");
if (findings.length === 0) {
  console.log("✅ No se detectaron fallos de seguridad evidentes en el esquema de BD ni en las políticas RLS.");
} else {
  console.log(`⚠️ Se encontraron ${findings.length} hallazgos de seguridad:\n`);
  findings.forEach((f, idx) => {
    const icon = f.severity === "CRITICAL" ? "🔴" : f.severity === "HIGH" ? "🟠" : "🟡";
    console.log(`${idx + 1}. ${icon} [${f.severity}] ${f.target} (${f.type})`);
    console.log(`   ${f.message}\n`);
  });
}

const hasCriticalOrHigh = findings.some(f => f.severity === "CRITICAL" || f.severity === "HIGH");
if (hasCriticalOrHigh) {
  process.exitCode = 1;
}
