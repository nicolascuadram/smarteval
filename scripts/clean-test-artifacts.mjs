#!/usr/bin/env node
/**
 * SmartEval — Limpieza de Documentos y Archivos Residuales de Pruebas
 * 
 * Este script purga cualquier archivo generado automáticamente por las pruebas
 * en la base de datos (tabla_archivo) y en el Storage de Supabase (material-evaluaciones),
 * asegurando que las evaluaciones de prueba manual queden libres de material residual.
 * 
 * Uso:
 *   pnpm run clean:test-artifacts
 *   node scripts/clean-test-artifacts.mjs
 */

import { execSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

console.log("\n============================================================");
console.log("   🧹  SMARTEVAL - LIMPIEZA DE ARTEFACTOS DE TESTING IA     ");
console.log("============================================================\n");

const pythonCleanupScript = `
import sys
from core.supabase_client import get_supabase_client

client = get_supabase_client()
eval_id = '631a92d6-1a6b-43e3-87ec-f1e480e0be70'

test_names = {
    'CONTROL 1: ESTRUCTURAS DE DATOS.pdf',
    'RÚBRICA: CONTROL ÁRBOLES.pdf',
    'PROYECTO: SISTEMA RAG.pdf',
    'PAUTA DE COTEJO - LAB REDES.pdf',
    'Nueva Prueba.pdf',
    'Nueva Prueba (2).pdf'
}

# 1. Consultar registros en tabla_archivo
res = client.table('tabla_archivo').select('*').eq('ref_evaluacion', eval_id).execute()
all_records = res.data or []

test_records = [r for r in all_records if r.get('nombre') in test_names]
legit_records = [r for r in all_records if r.get('nombre') not in test_names]

test_ids = [r['id'] for r in test_records]
print(f'[*] Registros de prueba detectados en tabla_archivo: {len(test_records)}')
print(f'[*] Registros legítimos preservados: {len(legit_records)}')

if test_ids:
    del_res = client.table('tabla_archivo').delete().in_('id', test_ids).execute()
    print(f'[+] Registros eliminados de tabla_archivo: {len(del_res.data or [])}')
else:
    print('[-] No habia registros residuales en tabla_archivo.')

# 2. Storage cleanup
keep_paths = set()
for r in legit_records:
    p = r.get('storage_path')
    if p:
        keep_paths.add(p)
        keep_paths.add(p.replace('.pdf', '_raw.pdf'))

storage_files = client.storage.from_('material-evaluaciones').list(f'evaluaciones/{eval_id}', {'limit': 1000}) or []
storage_names = [f['name'] for f in storage_files]

to_delete_storage = []
for s_name in storage_names:
    full_path = f'evaluaciones/{eval_id}/{s_name}'
    if full_path not in keep_paths:
        to_delete_storage.append(full_path)

print(f'[*] Archivos residuales detectados en Storage: {len(to_delete_storage)}')
if to_delete_storage:
    for i in range(0, len(to_delete_storage), 50):
        batch = to_delete_storage[i:i+50]
        client.storage.from_('material-evaluaciones').remove(batch)
    print(f'[+] {len(to_delete_storage)} archivos eliminados de Storage bucket material-evaluaciones.')
else:
    print('[-] No habia archivos residuales en Storage.')

print('\\n[OK] Estado final limpio y verificado.')
`;

try {
  console.log("[*] Ejecutando purga en contenedor 'smarteval-ai-service'...");
  const output = execSync(
    `docker exec -i smarteval-ai-service python -`,
    {
      cwd: rootDir,
      input: pythonCleanupScript,
      encoding: "utf-8",
      stdio: ["pipe", "inherit", "inherit"],
    }
  );
  console.log("\n============================================================");
  console.log("   ✅  LIMPIEZA COMPLETADA CON ÉXITO                         ");
  console.log("============================================================\n");
} catch (error) {
  console.error("\n[X] Error al ejecutar la limpieza de artefactos:", error.message);
  process.exit(1);
}
