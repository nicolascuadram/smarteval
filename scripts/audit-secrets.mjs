#!/usr/bin/env node
/**
 * SmartEval — Detección y Auditoría de Secretos y Credenciales Expuestas
 * 
 * Escanea archivos rastreados en Git (excluyendo node_modules, dist, etc.)
 * buscando tokens de API, llaves privadas, strings de conexión con passwords,
 * llaves de servicio de Supabase o VAPID private keys.
 * 
 * Uso:
 *   node scripts/audit-secrets.mjs
 */

import { execSync } from "child_process";
import fs from "fs";
import path from "path";

console.log("\n============================================================");
console.log("   🔑   SMARTEVAL - AUDITORÍA DE SECRETOS Y CREDENCIALES    ");
console.log("============================================================\n");

// Obtener lista de archivos rastreados por git
let gitFiles = [];
try {
  const stdout = execSync("git ls-files", { encoding: "utf-8", maxBuffer: 10 * 1024 * 1024 });
  gitFiles = stdout.split(/\r?\n/).filter(Boolean);
} catch (error) {
  console.error("❌ Error ejecutando 'git ls-files':", error.message);
  process.exit(1);
}

// Patrones de detección de secretos
const SECRET_PATTERNS = [
  {
    name: "OpenAI / OpenRouter API Key",
    regex: /sk-(?:proj-|live-|or-v1-)?[a-zA-Z0-9_-]{32,}/g,
    severity: "CRITICAL",
    filter: (match, content, file) => {
      // Excluir strings dummies obvios en tests
      if (file.includes("/test") || file.includes("test_") || file.includes(".test.")) {
        if (match.includes("abcdefghijklmnopqrstuvwxyz") || match.includes("0123456789") || match.includes("dummy")) {
          return false;
        }
      }
      return true;
    }
  },
  {
    name: "Google / Gemini API Key",
    regex: /AIzaSy[a-zA-Z0-9_-]{33}/g,
    severity: "CRITICAL"
  },
  {
    name: "RSA / Elliptic Private Key Block",
    regex: /-----BEGIN\s+(?:RSA|OPENSSH|EC|PGP|ENCRYPTED)?\s*PRIVATE\s+KEY-----/g,
    severity: "CRITICAL"
  },
  {
    name: "Supabase Service Role Key / JWT secreto",
    regex: /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[a-zA-Z0-9_.-]+/g,
    severity: "HIGH",
    filter: (match, content) => {
      // Filtrar placeholders obvios de prueba o documentación
      try {
        const parts = match.split(".");
        if (parts.length >= 2) {
          const payload = JSON.parse(Buffer.from(parts[1], "base64").toString("utf-8"));
          if (payload.role === "service_role") {
            return true;
          }
        }
      } catch (e) {}
      return false;
    }
  },
  {
    name: "Cadena de conexión con contraseña en texto claro",
    regex: /(?:postgres|postgresql|mysql|mongodb):\/\/[a-zA-Z0-9_-]+:([^@\s]{4,})@[a-zA-Z0-9._-]+:[0-9]+/g,
    severity: "MEDIUM",
    filter: (match, content) => {
      // Ignorar placeholders comunes como 'your-password', 'postgres', etc.
      return !match.includes("postgres:postgres") && !match.includes("user:password");
    }
  }
];

const ignoredExtensions = new Set([
  ".png", ".jpg", ".jpeg", ".ico", ".svg", ".webp", ".pdf", ".lock", ".woff", ".woff2", ".ttf"
]);

const findings = [];

for (const relPath of gitFiles) {
  const ext = path.extname(relPath).toLowerCase();
  if (ignoredExtensions.has(ext)) continue;
  if (relPath.includes("archive/") || relPath.endsWith(".example")) continue;

  let fileContent;
  try {
    fileContent = fs.readFileSync(relPath, "utf-8");
  } catch (e) {
    continue; // Archivo binario o inaccesible
  }

  for (const pattern of SECRET_PATTERNS) {
    pattern.regex.lastIndex = 0;
    let match;
    while ((match = pattern.regex.exec(fileContent)) !== null) {
      const fullMatch = match[0];
      if (pattern.filter && !pattern.filter(fullMatch, fileContent, relPath)) {
        continue;
      }

      // Calcular número de línea
      const linesUpToMatch = fileContent.substring(0, match.index).split("\n");
      const lineNum = linesUpToMatch.length;

      findings.push({
        severity: pattern.severity,
        name: pattern.name,
        file: relPath,
        line: lineNum,
        masked: fullMatch.slice(0, 6) + "..." + fullMatch.slice(-4)
      });
    }
  }
}

console.log(`[i] Archivos inspeccionados en Git: ${gitFiles.length}`);
console.log("\n--- RESULTADOS DEL ESCANEO DE SECRETOS ---\n");

if (findings.length === 0) {
  console.log("✅ No se detectaron secretos ni credenciales críticas expuestas en los archivos del repositorio.");
} else {
  console.log(`⚠️ Se encontraron ${findings.length} potenciales credenciales expuestas:\n`);
  findings.forEach((f, idx) => {
    const icon = f.severity === "CRITICAL" ? "🔴" : f.severity === "HIGH" ? "🟠" : "🟡";
    console.log(`${idx + 1}. ${icon} [${f.severity}] ${f.file}:${f.line} — ${f.name} (${f.masked})`);
  });
  process.exitCode = 1;
}
