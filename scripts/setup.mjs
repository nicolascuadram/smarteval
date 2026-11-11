#!/usr/bin/env node
/**
 * SmartEval — Script de Inicialización y Configuración Completa
 * 
 * Este script centraliza y automatiza toda la puesta en marcha inicial del sistema:
 *   1. Instalación de dependencias (pnpm install).
 *   2. Generación segura de llaves criptográficas y archivo maestro '.env' (incluye JWT, JWKS y VAPID Push).
 *   3. Inicio de los servicios base de backend en Docker.
 *   4. Inicialización completa de la base de datos (esquemas, storage, RLS y cuenta Admin).
 * 
 * Tras ejecutar este script, el sistema queda 100% listo para arrancar en cualquiera
 * de los entornos: 'pnpm run dev', 'pnpm run tunnel' o 'pnpm run prod'.
 * 
 * Usage:
 *   pnpm run setup                                    # Configuración estándar local
 *   pnpm run setup -- --domain midominio.com          # Configuración con dominio de producción
 *   pnpm run setup -- --ip 192.168.1.100              # Configuración con IP pública (Magic DNS <ip>.sslip.io)
 *   pnpm run setup -- --test                          # Modo prueba: solo genera '.env.test' sin tocar BD ni Docker
 *   pnpm run setup -- --force                         # Sobrescribe '.env' y reinicializa todo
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

const ipRegex = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
const ipArgIndex = process.argv.findIndex((arg) => arg === "--ip");
let targetIp =
  ipArgIndex !== -1 && process.argv[ipArgIndex + 1] && !process.argv[ipArgIndex + 1].startsWith("--")
    ? process.argv[ipArgIndex + 1].trim()
    : null;

const domainArgIndex = process.argv.findIndex((arg) => arg === "--domain" || arg === "--prod");
let targetDomain =
  domainArgIndex !== -1 && process.argv[domainArgIndex + 1] && !process.argv[domainArgIndex + 1].startsWith("--")
    ? process.argv[domainArgIndex + 1].trim()
    : null;

if (targetIp) {
  targetDomain = `${targetIp}.sslip.io`;
} else if (targetDomain && ipRegex.test(targetDomain)) {
  console.log(`  ℹ️  Se detectó una dirección IPv4 pura (${targetDomain}). Se configuró automáticamente como '${targetDomain}.sslip.io' para habilitar certificados SSL válidos de Caddy.`);
  targetDomain = `${targetDomain}.sslip.io`;
}

const targetFile = isTestMode ? path.resolve(rootDir, ".env.test") : envPath;
const targetFileName = isTestMode ? ".env.test" : ".env";

console.log("\n============================================================");
console.log("       🛠️  SMARTEVAL - CONFIGURACIÓN INICIAL DEL SISTEMA     ");
console.log("============================================================");
if (targetDomain) {
  console.log(`  🌐 Dominio objetivo configurado: \x1b[36m${targetDomain}\x1b[0m`);
}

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

  let activeContent = fs.readFileSync(envPath, "utf-8");
  let modified = false;

  // Limpiar variable obsoleta STUDIO_DOMAIN si existe
  if (/^STUDIO_DOMAIN=.*$/m.test(activeContent)) {
    activeContent = activeContent.replace(/^STUDIO_DOMAIN=.*\r?\n?/gm, "");
    modified = true;
  }

  // Si se pasó un dominio en CLI, sincronizar variables de red/proxy
  if (targetDomain) {
    console.log(`      🌐 Actualizando variables para el dominio de producción: ${targetDomain}`);
    activeContent = activeContent
      .replace(/^PROXY_DOMAIN=.*$/m, `PROXY_DOMAIN=${targetDomain}`)
      .replace(/^API_EXTERNAL_URL=.*$/m, `API_EXTERNAL_URL=https://${targetDomain}`)
      .replace(/^SITE_URL=.*$/m, `SITE_URL=https://${targetDomain}`)
      .replace(/^PUBLIC_SUPABASE_URL=.*$/m, `PUBLIC_SUPABASE_URL=https://${targetDomain}`)
      .replace(/^TLS_CONFIG=.*$/m, `TLS_CONFIG=`);

    const redirectMatch = activeContent.match(/^ADDITIONAL_REDIRECT_URLS=(.*)$/m);
    if (redirectMatch && !redirectMatch[1].includes(targetDomain)) {
      activeContent = activeContent.replace(
        /^ADDITIONAL_REDIRECT_URLS=(.*)$/m,
        `ADDITIONAL_REDIRECT_URLS=${redirectMatch[1].trim()},https://${targetDomain}/**`
      );
    }
    modified = true;
  }

  // Garantizar que PUBLIC_SUPABASE_KEY y PUBLIC_SUPABASE_URL existan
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
    const url = targetDomain ? `https://${targetDomain}` : "http://localhost:8000";
    if (/^PUBLIC_SUPABASE_URL=.*$/m.test(activeContent)) {
      activeContent = activeContent.replace(/^PUBLIC_SUPABASE_URL=.*$/m, `PUBLIC_SUPABASE_URL=${url}`);
    } else {
      activeContent += `\nPUBLIC_SUPABASE_URL=${url}`;
    }
    modified = true;
  }

  // Generar llaves VAPID si faltan o contienen placeholder
  const vapidMatch = activeContent.match(/^VAPID_PUBLIC_KEY=(.*)$/m);
  if (!vapidMatch || !vapidMatch[1].trim() || vapidMatch[1].includes("your-vapid")) {
    const { publicKey: vapidPubKey, privateKey: vapidPrivKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const jwkPub = vapidPubKey.export({ format: "jwk" });
    const jwkPriv = vapidPrivKey.export({ format: "jwk" });
    const pubKey = Buffer.concat([Buffer.from([4]), Buffer.from(jwkPub.x, "base64url"), Buffer.from(jwkPub.y, "base64url")]).toString("base64url");
    const privKey = jwkPriv.d;

    if (vapidMatch) {
      activeContent = activeContent.replace(/^VAPID_PUBLIC_KEY=.*$/m, `VAPID_PUBLIC_KEY=${pubKey}`);
    } else {
      activeContent += `\nVAPID_PUBLIC_KEY=${pubKey}`;
    }
    if (/^VAPID_PRIVATE_KEY=.*$/m.test(activeContent)) {
      activeContent = activeContent.replace(/^VAPID_PRIVATE_KEY=.*$/m, `VAPID_PRIVATE_KEY=${privKey}`);
    } else {
      activeContent += `\nVAPID_PRIVATE_KEY=${privKey}`;
    }
    modified = true;
    console.log("      ✓ Llaves VAPID (Web Push PWA) generadas e integradas.");
  }

  // Asegurar que las variables de Azure AD y Admin existan en .env
  if (!/^ADMIN_EMAIL=/m.test(activeContent)) {
    activeContent += `\nADMIN_EMAIL=admin@smarteval.cl`;
    modified = true;
  }
  if (!/^AZURE_CLIENT_ID=/m.test(activeContent)) {
    activeContent += `\nAZURE_CLIENT_ID=tu-azure-client-id-aqui`;
    modified = true;
  }
  if (!/^AZURE_SECRET=/m.test(activeContent)) {
    activeContent += `\nAZURE_SECRET=tu-azure-client-secret-aqui`;
    modified = true;
  }

  if (modified) {
    fs.writeFileSync(envPath, activeContent, "utf-8");
    console.log("      ✓ Variables de entorno sincronizadas en '.env'.");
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

  // 6. Generación de llaves VAPID nativas para Web Push (P-256)
  const { publicKey: vapidPubKey, privateKey: vapidPrivKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwkPub = vapidPubKey.export({ format: "jwk" });
  const jwkPriv = vapidPrivKey.export({ format: "jwk" });
  const vapid_public_key = Buffer.concat([
    Buffer.from([4]),
    Buffer.from(jwPub(jwkPub.x)),
    Buffer.from(jwPub(jwkPub.y))
  ]).toString("base64url");
  function jwPub(str) { return Buffer.from(str, "base64url"); }
  const vapid_private_key = jwkPriv.d;

  // 7. Enrutamiento y Dominio (Local vs Producción)
  const proxy_domain = targetDomain || "localhost";
  const api_external_url = targetDomain ? `https://${targetDomain}` : "https://localhost";
  const site_url = targetDomain ? `https://${targetDomain}` : "https://localhost";
  const additional_redirect_urls = targetDomain
    ? `https://*.trycloudflare.com/**,https://localhost/**,https://${targetDomain}/**`
    : `https://*.trycloudflare.com/**,https://localhost/**`;
  const public_supabase_url = targetDomain ? `https://${targetDomain}` : "http://localhost:8000";
  const admin_email = process.env.ADMIN_EMAIL || "admin@smarteval.cl";

  // 8. Cargar plantilla .env.example y sustituir valores
  let content = fs.readFileSync(envExamplePath, "utf-8");

  const replacements = {
    ADMIN_EMAIL: admin_email,
    POSTGRES_PASSWORD: postgres_password,
    JWT_SECRET: jwt_secret,
    ANON_KEY: anon_key,
    SERVICE_ROLE_KEY: service_role_key,
    SUPABASE_PUBLISHABLE_KEY: publishable_key,
    SUPABASE_SECRET_KEY: secret_key,
    PUBLIC_SUPABASE_KEY: publishable_key,
    PUBLIC_SUPABASE_URL: public_supabase_url,
    JWT_KEYS: JSON.stringify(jwksKeypair.keys),
    JWT_JWKS: JSON.stringify(jwksPublic),
    ANON_KEY_ASYMMETRIC: anon_key_asymmetric,
    SERVICE_ROLE_KEY_ASYMMETRIC: service_role_key_asymmetric,
    DASHBOARD_PASSWORD: dashboard_password,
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
    DOCKER_SOCKET_LOCATION: "/var/run/docker.sock",
    VAPID_PUBLIC_KEY: vapid_public_key,
    VAPID_PRIVATE_KEY: vapid_private_key,
    PROXY_DOMAIN: proxy_domain,
    API_EXTERNAL_URL: api_external_url,
    SITE_URL: site_url,
    ADDITIONAL_REDIRECT_URLS: additional_redirect_urls,
    TLS_CONFIG: "",
  };

  for (const [key, value] of Object.entries(replacements)) {
    const regex = new RegExp(`^${key}=.*$`, "gm");
    if (regex.test(content)) {
      content = content.replace(regex, `${key}=${value}`);
    } else {
      content += `\n${key}=${value}`;
    }
  }

  // Asegurar placeholders de Azure si faltaban
  if (!/^AZURE_CLIENT_ID=/m.test(content)) {
    content += `\nAZURE_CLIENT_ID=tu-azure-client-id-aqui`;
  }
  if (!/^AZURE_SECRET=/m.test(content)) {
    content += `\nAZURE_SECRET=tu-azure-client-secret-aqui`;
  }

  fs.writeFileSync(targetFile, content, "utf-8");
  console.log(`      ✓ Archivo '${targetFileName}' generado con éxito con llaves criptográficas completas.`);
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
  // PostgreSQL initdb falla si el directorio contiene archivos residuales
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

// 2. Si el contenedor 'supabase-db' quedó previamente en un ciclo de reinicio fallido, removerlo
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
// FASE 4: Inicialización del Esquema y Almacenamiento
// -------------------------------------------------------------
console.log("\n[4/4] Inicializando esquema de datos, almacenamiento y políticas de seguridad...");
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
const finalEnv = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf-8") : "";
const dashPassMatch = finalEnv.match(/^DASHBOARD_PASSWORD=(.*)$/m);
const dashPass = dashPassMatch ? dashPassMatch[1].trim() : "(en .env)";
const domainMatch = finalEnv.match(/^PROXY_DOMAIN=(.*)$/m);
const activeDomain = domainMatch ? domainMatch[1].trim() : "localhost";

console.log("\n============================================================");
console.log("       🎉  SMARTEVAL - SISTEMA 100% CONFIGURADO Y LISTO     ");
console.log("============================================================");
console.log("  La infraestructura base ya se encuentra completamente inicializada.\n");

console.log("  📌 Accesos de Infraestructura:");
console.log(`     • Supabase Studio (Subdominio):  https://studio.${activeDomain} (smartadmin / ${dashPass})`);
console.log(`     • Supabase Studio (Puerto 8443): https://${activeDomain}:8443 (smartadmin / ${dashPass})`);
console.log("     • Llaves Web Push PWA:   \x1b[32mGeneradas automáticamente (VAPID P-256)\x1b[0m\n");

console.log("  ⚠️  CONFIGURACIONES EXTERNAS PENDIENTES EN '.env':");
console.log("     Para completar la puesta en marcha, edita tu '.env' (nano .env) con:");
console.log("     1. Cuenta de Administrador:");
console.log("        • ADMIN_EMAIL:      Correo del administrador del sistema (ej: tu-correo@dominio.cl)");
console.log("     2. Servidor SMTP (Recuperación y Confirmación de cuentas):");
console.log("        • SMTP_HOST:        Servidor SMTP (ej: smtp-relay.brevo.com, smtp.resend.com, smtp.gmail.com)");
console.log("        • SMTP_PORT:        Puerto SMTP (ej: 587 o 465)");
console.log("        • SMTP_USER:        Usuario o credencial SMTP");
console.log("        • SMTP_PASS:        Contraseña o API Key SMTP");
console.log("        • SMTP_ADMIN_EMAIL: Correo remitente autorizado");
console.log("     3. Microsoft Entra ID (Azure AD - OAuth Institucional @utalca.cl):");
console.log("        • AZURE_CLIENT_ID:  ID de la Aplicación en Azure Portal");
console.log("        • AZURE_SECRET:     Valor del Secreto de Cliente en Azure Portal");
console.log("     4. Inteligencia Artificial (Microservicio FastAPI):");
console.log("        • OPENROUTER_API_KEY: Clave de OpenRouter para LLM y RAG\n");

console.log("  👉 PASO SIGUIENTE OBLIGATORIO:");
console.log("     Tras editar tu archivo '.env', inicializa la cuenta del administrador ejecutando:");
console.log("       \x1b[33mpnpm run init-admin\x1b[0m\n");

console.log("  🚀 Comandos para Iniciar la Plataforma (una vez creado el administrador):");
console.log("     • Producción:            \x1b[36mpnpm run prod\x1b[0m   (docker compose up -d --build)");
console.log("     • Desarrollo Local:      \x1b[36mpnpm run dev\x1b[0m    (http://localhost:4321)");
console.log("     • Pruebas Móvil (Túnel): \x1b[36mpnpm run tunnel\x1b[0m (Cloudflare Quick Tunnel)");
console.log("============================================================\n");
