#!/usr/bin/env node
/**
 * SmartEval — Script de Inicialización y Configuración Completa
 * 
 * Este script centraliza y automatiza toda la puesta en marcha inicial del sistema:
 *   1. Instalación de dependencias (pnpm install).
 *   2. Generación segura de llaves criptográficas y archivo maestro '.env'.
 *   3. Inicio de los servicios base de backend en Docker.
 *   4. Inicialización completa de la base de datos (esquemas, storage, RLS y cuenta Admin).
 * 
 * Tras ejecutar este script, el sistema queda 100% listo para arrancar en cualquiera
 * de los entornos: 'pnpm run dev', 'pnpm run tunnel' o 'pnpm run prod'.
 * 
 * Usage:
 *   pnpm run setup           # Configuración completa del sistema
 *   pnpm run setup -- --test # Modo prueba: solo genera '.env.test' sin tocar BD ni Docker
 *   pnpm run setup -- --force # Sobrescribe '.env' y reinicializa todo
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
const isForceMode = process.argv.includes("--force");
const targetFile = isTestMode ? path.resolve(rootDir, ".env.test") : envPath;
const targetFileName = isTestMode ? ".env.test" : ".env";

console.log("\n============================================================");
console.log("       🛠️  SMARTEVAL - CONFIGURACIÓN INICIAL DEL SISTEMA     ");
console.log("============================================================");

// -------------------------------------------------------------
// FASE 1: Verificación e Instalación de Dependencias
// -------------------------------------------------------------
if (!isTestMode) {
  console.log("\n[1/4] Verificando e instalando dependencias (pnpm install)...");
  try {
    execSync("pnpm install", {
      cwd: rootDir,
      stdio: "inherit",
    });
    // Garantizar que frontend tenga sus dependencias instaladas (Astro y librerías)
    const frontendBin = path.resolve(
      rootDir,
      "frontend",
      "node_modules",
      ".bin",
      process.platform === "win32" ? "astro.cmd" : "astro"
    );
    if (!fs.existsSync(frontendBin)) {
      console.log("      Instalando dependencias de frontend (Astro)...");
      execSync("pnpm --dir frontend install", {
        cwd: rootDir,
        stdio: "inherit",
      });
    }
    console.log("      ✓ Dependencias de raíz y frontend instaladas correctamente.");
  } catch (error) {
    console.warn("  [!] Aviso al ejecutar pnpm install:", error.message);
  }
}

// -------------------------------------------------------------
// FASE 2: Generación de Llaves y Archivo .env
// -------------------------------------------------------------
console.log("\n[2/4] Generando secretos criptográficos y llaves de Supabase...");

const envAlreadyExists = fs.existsSync(envPath);

if (!isTestMode && envAlreadyExists && !isForceMode) {
  console.log("      ℹ️  Ya existe un archivo '.env' configurado.");
  console.log("      Se conservarán tus llaves activas existentes (usa '--force' si deseas regenerarlas).");

  // Garantizar que PUBLIC_SUPABASE_KEY y PUBLIC_SUPABASE_URL existan y estén sincronizadas
  let activeContent = fs.readFileSync(envPath, "utf-8");
  let modified = false;
  if (!/^PUBLIC_SUPABASE_KEY=.+$/m.test(activeContent)) {
    const pubKeyMatch = activeContent.match(/^SUPABASE_PUBLISHABLE_KEY=(.*)$/m);
    const pubKey = pubKeyMatch ? pubKeyMatch[1].trim() : "";
    if (/^PUBLIC_SUPABASE_KEY=.*$/m.test(activeContent)) {
      activeContent = activeContent.replace(/^PUBLIC_SUPABASE_KEY=.*$/m, `PUBLIC_SUPABASE_KEY=${pubKey}`);
    } else {
      activeContent += `\nPUBLIC_SUPABASE_KEY=${pubKey}`;
    }
    modified = true;
  }
  if (!/^PUBLIC_SUPABASE_URL=.+$/m.test(activeContent)) {
    if (/^PUBLIC_SUPABASE_URL=.*$/m.test(activeContent)) {
      activeContent = activeContent.replace(/^PUBLIC_SUPABASE_URL=.*$/m, `PUBLIC_SUPABASE_URL=http://localhost:8000`);
    } else {
      activeContent += `\nPUBLIC_SUPABASE_URL=http://localhost:8000`;
    }
    modified = true;
  }
  if (modified) {
    fs.writeFileSync(envPath, activeContent, "utf-8");
    console.log("      ✓ Variables públicas de frontend sincronizadas en '.env'.");
  }
} else {
  if (!fs.existsSync(envExamplePath)) {
    console.error(`\n[X] Error: No se encontró el archivo base '${envExamplePath}'.`);
    process.exit(1);
  }

  // 1. Secretos y JWT base
  const jwt_secret = crypto.randomBytes(30).toString("base64");
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + 5 * 365 * 24 * 3600; // 5 años

  function base64UrlEncode(strOrBuffer) {
    const buf = Buffer.isBuffer(strOrBuffer) ? strOrBuffer : Buffer.from(strOrBuffer);
    return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  }

  // 2. Llaves simétricas (HS256)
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

  // 6. Cargar plantilla .env.example y sustituir valores
  // NOTA: DASHBOARD_PASSWORD_HASH se deja vacío porque Caddy calcula el hash dinámicamente
  // al arrancar el contenedor a partir de DASHBOARD_PASSWORD, evitando advertencias de '$'.
  let content = fs.readFileSync(envExamplePath, "utf-8");

  const replacements = {
    POSTGRES_PASSWORD: postgres_password,
    JWT_SECRET: jwt_secret,
    ANON_KEY: anon_key,
    SERVICE_ROLE_KEY: service_role_key,
    SUPABASE_PUBLISHABLE_KEY: publishable_key,
    SUPABASE_SECRET_KEY: secret_key,
    PUBLIC_SUPABASE_KEY: publishable_key,
    PUBLIC_SUPABASE_URL: "http://localhost:8000",
    JWT_KEYS: JSON.stringify(jwksKeypair.keys),
    JWT_JWKS: JSON.stringify(jwksPublic),
    ANON_KEY_ASYMMETRIC: anon_key_asymmetric,
    SERVICE_ROLE_KEY_ASYMMETRIC: service_role_key_asymmetric,
    DASHBOARD_PASSWORD: dashboard_password,
    DASHBOARD_PASSWORD_HASH: "",
    SECRET_KEY_BASE: secret_key_base,
    VAULT_ENC_KEY: vault_enc_key,
    PG_META_CRYPTO_KEY: pg_meta_crypto_key,
    LOGFLARE_PUBLIC_ACCESS_TOKEN: logflare_public_access_token,
    LOGFLARE_PRIVATE_ACCESS_TOKEN: logflare_private_access_token,
    S3_PROTOCOL_ACCESS_KEY_ID: s3_protocol_access_key_id,
    S3_PROTOCOL_ACCESS_KEY_SECRET: s3_protocol_access_key_secret,
    MINIO_ROOT_PASSWORD: minio_root_password,
    PGRST_DB_SCHEMAS: "public,storage,graphql_public",
    PGRST_DB_MAX_ROWS: "1000",
    PGRST_DB_EXTRA_SEARCH_PATH: "public,extensions",
    FUNCTIONS_VERIFY_JWT: "false",
    DOCKER_SOCKET_LOCATION: "/var/run/docker.sock"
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
  console.log(`      ✓ Archivo '${targetFileName}' generado con éxito.`);
}

// Purgar archivos .env residuales en subdirectorios para asegurar uso exclusivo de /.env
const redundantEnvs = [
  path.resolve(rootDir, "frontend", ".env"),
  path.resolve(rootDir, "frontend", ".env.bak"),
  path.resolve(rootDir, "backend", ".env"),
  path.resolve(rootDir, "backend", ".env.bak"),
  path.resolve(rootDir, "backend", "supabase", ".env"),
  path.resolve(rootDir, "backend", "supabase", ".env.bak"),
  path.resolve(rootDir, ".env.bak"),
];
for (const p of redundantEnvs) {
  if (fs.existsSync(p)) {
    try { fs.unlinkSync(p); } catch {}
  }
}

// En modo test, finalizamos aquí
if (isTestMode) {
  console.log("\n[+] Modo prueba completado: '.env.test' generado para validación.");
  process.exit(0);
}

// -------------------------------------------------------------
// FASE 3: Levantamiento de Servicios Base de Backend en Docker
// -------------------------------------------------------------
console.log("\n[3/4] Levantando servicios de base de datos y backend...");

// 1. Asegurar directorios de volúmenes requeridos
const dbDataDir = path.resolve(rootDir, "backend", "volumes", "db", "data");
const storageDir = path.resolve(rootDir, "backend", "volumes", "storage");
if (!fs.existsSync(dbDataDir)) {
  fs.mkdirSync(dbDataDir, { recursive: true });
} else {
  // PostgreSQL initdb falla críticamente si el directorio contiene CUALQUIER archivo, incluido .gitkeep
  const gitkeepFile = path.resolve(dbDataDir, ".gitkeep");
  if (fs.existsSync(gitkeepFile)) {
    try {
      fs.unlinkSync(gitkeepFile);
    } catch {}
  }
}
if (!fs.existsSync(storageDir)) {
  fs.mkdirSync(storageDir, { recursive: true });
}

// 2. Si el contenedor 'supabase-db' quedó previamente en un ciclo de reinicio fallido, removerlo para recrear limpio
try {
  const dbStatus = execSync('docker inspect supabase-db --format "{{.State.Status}}"', {
    stdio: ["pipe", "pipe", "pipe"],
  }).toString().trim();
  if (dbStatus === "restarting" || dbStatus === "dead") {
    execSync("docker rm -f supabase-db", { stdio: ["pipe", "pipe", "pipe"] });
  }
} catch {
  // El contenedor no existe aún, comportamiento normal en el primer arranque
}

try {
  execSync("docker compose up -d db kong auth storage rest", {
    cwd: rootDir,
    stdio: "inherit",
  });
} catch (error) {
  console.error("\n[X] Error al iniciar los contenedores de Docker:");
  console.error(error.message);
  process.exit(1);
}

// -------------------------------------------------------------
// FASE 4: Inicialización del Esquema y Administrador
// -------------------------------------------------------------
console.log("\n[4/4] Inicializando esquema de datos, almacenamiento y cuenta Administrador...");
try {
  execSync("node scripts/init-db.mjs", {
    cwd: rootDir,
    stdio: "inherit",
  });
} catch (error) {
  console.error("\n[X] Error al inicializar la base de datos:");
  console.error(error.message);
  process.exit(1);
}

// -------------------------------------------------------------
// RESUMEN FINAL
// -------------------------------------------------------------
console.log("============================================================");
console.log("       🎉  SMARTEVAL - SISTEMA 100% CONFIGURADO Y LISTO     ");
console.log("============================================================");
console.log("  La plataforma ya se encuentra completamente inicializada.");
console.log("  Puedes iniciar ahora cualquiera de los 3 entornos:\n");
console.log("  1. Desarrollo Local:   \x1b[36mpnpm run dev\x1b[0m       (http://localhost:4321)");
console.log("  2. Pruebas / Móvil:    \x1b[36mpnpm run tunnel\x1b[0m    (con túnel de Cloudflare)");
console.log("  3. Producción:         \x1b[36mpnpm run prod\x1b[0m      (stack compilado en puerto 443)\n");
console.log("  Cuenta de Administrador:");
console.log("    Correo:              \x1b[32madmin@smarteval.cl\x1b[0m");
console.log("    Contraseña:          \x1b[33mAdmin1234!\x1b[0m");
console.log("============================================================\n");
