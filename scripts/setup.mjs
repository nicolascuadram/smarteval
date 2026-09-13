#!/usr/bin/env node
/**
 * SmartEval — Script de Configuración Inicial Automatizada
 * 
 * Este script automatiza la generación de llaves criptográficas y contraseñas
 * para una instalación fresca de SmartEval y Supabase Self-Hosted.
 * 
 * SEGURIDAD:
 * - Si ya existe un archivo '.env' en la raíz, NUNCA se sobrescribirá.
 * - Soporta el flag '--test' para verificar la generación creando '.env.test'.
 * 
 * Usage:
 *   pnpm run setup           # Genera '.env' si no existe
 *   pnpm run setup -- --test # Genera '.env.test' para pruebas de generación
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const envPath = path.resolve(rootDir, ".env");
const envExamplePath = path.resolve(rootDir, ".env.example");

const isTestMode = process.argv.includes("--test");
const targetFile = isTestMode ? path.resolve(rootDir, ".env.test") : envPath;
const targetFileName = isTestMode ? ".env.test" : ".env";

console.log("\n============================================================");
console.log("       🛠️  SMARTEVAL - CONFIGURACIÓN INICIAL DEL SISTEMA     ");
console.log("============================================================");

// GUARD ESTRICTO: Proteger .env existente
if (!isTestMode && fs.existsSync(envPath)) {
  console.warn("\n [!] ADVERTENCIA: Ya existe un archivo '.env' configurado.");
  console.warn("     Para proteger tus credenciales activas, llaves de Auth y contraseñas,");
  console.warn("     este script NUNCA sobrescribe el archivo '.env' existente.\n");
  console.warn("     Si deseas probar la generación en un archivo seguro, ejecuta:");
  console.warn("       pnpm run setup -- --test\n");
  console.warn("     Esto creará '.env.test' sin tocar tu configuración actual.");
  console.warn("============================================================\n");
  process.exit(0);
}

if (!fs.existsSync(envExamplePath)) {
  console.error(`\n[X] Error: No se encontró el archivo base '${envExamplePath}'.`);
  process.exit(1);
}

console.log(`\n[*] Modo: ${isTestMode ? "PRUEBA (--test) -> " + targetFileName : "INSTALACIÓN NUEVA -> " + targetFileName}`);
console.log("[*] Generando secretos criptográficos y llaves oficiales de Supabase...");

// 1. Secretos y JWT base
const jwt_secret = crypto.randomBytes(30).toString("base64");
const iat = Math.floor(Date.now() / 1000);
const exp = iat + 5 * 365 * 24 * 3600; // 5 años

function base64UrlEncode(strOrBuffer) {
  const buf = Buffer.isBuffer(strOrBuffer) ? strOrBuffer : Buffer.from(strOrBuffer);
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

// 2. Llaves simétricas legadas (HS256)
function signHS256(payload, secret) {
  const header = { alg: "HS256", typ: "JWT" };
  const b64Header = base64UrlEncode(JSON.stringify(header));
  const b64Payload = base64UrlEncode(JSON.stringify(payload));
  const content = `${b64Header}.${b64Payload}`;
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(content);
  const sig = base64UrlEncode(hmac.digest());
  return `${content}.${sig}`;
}

const anon_key = signHS256({ role: "anon", iss: "supabase", iat, exp }, jwt_secret);
const service_role_key = signHS256({ role: "service_role", iss: "supabase", iat, exp }, jwt_secret);

// 3. Llaves asimétricas EC P-256 (ES256) y JWKS
const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwkPrivate = privateKey.export({ format: "jwk" });
const kid = crypto.randomUUID();

const octKey = {
  kty: "oct",
  k: Buffer.from(jwt_secret).toString("base64url"),
  alg: "HS256"
};

const jwksKeypair = {
  keys: [
    {
      kty: "EC",
      kid,
      use: "sig",
      key_ops: ["sign", "verify"],
      alg: "ES256",
      ext: true,
      crv: jwkPrivate.crv,
      x: jwkPrivate.x,
      y: jwkPrivate.y,
      d: jwkPrivate.d
    },
    octKey
  ]
};

const jwksPublic = {
  keys: [
    {
      kty: "EC",
      kid,
      use: "sig",
      key_ops: ["verify"],
      alg: "ES256",
      ext: true,
      crv: jwkPrivate.crv,
      x: jwkPrivate.x,
      y: jwkPrivate.y
    },
    octKey
  ]
};

function signES256(payload) {
  const header = { alg: "ES256", typ: "JWT", kid };
  const b64Header = Buffer.from(JSON.stringify(header)).toString("base64url");
  const b64Payload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const data = `${b64Header}.${b64Payload}`;
  const sig = crypto.sign("SHA256", Buffer.from(data), {
    key: privateKey,
    dsaEncoding: "ieee-p1363"
  }).toString("base64url");
  return `${data}.${sig}`;
}

const anon_key_asymmetric = signES256({ role: "anon", iss: "supabase", iat, exp });
const service_role_key_asymmetric = signES256({ role: "service_role", iss: "supabase", iat, exp });

// 4. Llaves opacas con Checksum (sb_publishable_ / sb_secret_)
const PROJECT_REF = "supabase-self-hosted";
function generateOpaqueKey(prefix) {
  const random = crypto.randomBytes(17).toString("base64url").slice(0, 22);
  const intermediate = prefix + random;
  const checksum = crypto.createHash("sha256")
    .update(PROJECT_REF + "|" + intermediate)
    .digest("base64url")
    .slice(0, 8);
  return `${intermediate}_${checksum}`;
}

const publishable_key = generateOpaqueKey("sb_publishable_");
const secret_key = generateOpaqueKey("sb_secret_");

// 5. Contraseñas y secretos auxiliares
const postgres_password = crypto.randomBytes(16).toString("hex");
const dashboard_password = crypto.randomBytes(16).toString("hex");
const secret_key_base = crypto.randomBytes(48).toString("base64");
const vault_enc_key = crypto.randomBytes(16).toString("hex");
const pg_meta_crypto_key = crypto.randomBytes(24).toString("base64");
const logflare_public_access_token = crypto.randomBytes(24).toString("base64");
const logflare_private_access_token = crypto.randomBytes(24).toString("base64");
const s3_protocol_access_key_id = crypto.randomBytes(16).toString("hex");
const s3_protocol_access_key_secret = crypto.randomBytes(32).toString("hex");
const minio_root_password = crypto.randomBytes(16).toString("hex");

// 6. Generar hash bcrypt para Caddy Dashboard
let dashboard_password_hash = "";
try {
  dashboard_password_hash = execSync(`docker run --rm caddy:2-alpine caddy hash-password --plaintext "${dashboard_password}"`, {
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"]
  }).trim();
} catch {
  console.warn("  [!] Aviso: No se pudo invocar docker para generar DASHBOARD_PASSWORD_HASH.");
  dashboard_password_hash = "$2a$14$PLACEHOLDER_HASH_GENERATE_WITH_CADDY";
}

// 7. Cargar plantilla .env.example y sustituir valores
let content = fs.readFileSync(envExamplePath, "utf-8");

const replacements = {
  POSTGRES_PASSWORD: postgres_password,
  JWT_SECRET: jwt_secret,
  ANON_KEY: anon_key,
  SERVICE_ROLE_KEY: service_role_key,
  SUPABASE_PUBLISHABLE_KEY: publishable_key,
  SUPABASE_SECRET_KEY: secret_key,
  JWT_KEYS: JSON.stringify(jwksKeypair.keys),
  JWT_JWKS: JSON.stringify(jwksPublic),
  ANON_KEY_ASYMMETRIC: anon_key_asymmetric,
  SERVICE_ROLE_KEY_ASYMMETRIC: service_role_key_asymmetric,
  DASHBOARD_PASSWORD: dashboard_password,
  DASHBOARD_PASSWORD_HASH: dashboard_password_hash,
  SECRET_KEY_BASE: secret_key_base,
  VAULT_ENC_KEY: vault_enc_key,
  PG_META_CRYPTO_KEY: pg_meta_crypto_key,
  LOGFLARE_PUBLIC_ACCESS_TOKEN: logflare_public_access_token,
  LOGFLARE_PRIVATE_ACCESS_TOKEN: logflare_private_access_token,
  S3_PROTOCOL_ACCESS_KEY_ID: s3_protocol_access_key_id,
  S3_PROTOCOL_ACCESS_KEY_SECRET: s3_protocol_access_key_secret,
  MINIO_ROOT_PASSWORD: minio_root_password
};

for (const [key, value] of Object.entries(replacements)) {
  const regex = new RegExp(`^${key}=.*$`, "gm");
  if (regex.test(content)) {
    content = content.replace(regex, `${key}=${value}`);
  } else {
    content += `\n${key}=${value}`;
  }
}

fs.writeFileSync(targetFile, content, "utf-8");

console.log(`\n[+] Archivo '${targetFileName}' generado con éxito.`);
console.log("\n============================================================");
console.log("            🔑 RESUMEN DE CREDENCIALES GENERADAS             ");
console.log("============================================================");
console.log(`  Supabase Publishable Key: ${publishable_key}`);
console.log(`  Supabase Dashboard User:  smartadmin`);
console.log(`  Supabase Dashboard Pass:  ${dashboard_password}`);
console.log(`  Postgres Database Pass:   ${postgres_password}`);
console.log("============================================================");
if (!isTestMode) {
  console.log("\nPasos siguientes recomendados:");
  console.log("  1. Iniciar servicios:  pnpm run dev");
  console.log("  2. Crear Admin en BD:  pnpm run init-admin");
  console.log("  3. Acceso local:       https://localhost\n");
}
