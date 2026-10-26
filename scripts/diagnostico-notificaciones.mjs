#!/usr/bin/env node
/**
 * Script de Diagnóstico de Visibilidad de Evaluaciones y Archivos, Notificaciones y Web Push (PWA)
 * Uso: node scripts/diagnostico-notificaciones.mjs
 */

import { execSync } from 'node:child_process';

function runPsql(title, sql) {
    console.log(`\n================================================================================`);
    console.log(`🔎 ${title}`);
    console.log(`================================================================================`);
    try {
        const escapedSql = sql.replace(/\s+/g, ' ').trim();
        const cmd = `docker exec supabase-db psql -U postgres -d postgres -P pager=off -c "${escapedSql}"`;
        const output = execSync(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
        console.log(output.trim());
    } catch (err) {
        const stderr = err?.stderr ? String(err.stderr).trim() : err.message;
        console.error(`⚠️  No se pudo ejecutar la consulta en el contenedor 'supabase-db':\n   ${stderr}`);
    }
}

function checkAdbDevices() {
    console.log(`\n================================================================================`);
    console.log(`📱 5. Depuración Android PWA / Web Push (ADB)`);
    console.log(`================================================================================`);
    try {
        const adbOut = execSync('adb devices -l', { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
        console.log(adbOut.trim());
        console.log(`\n💡 Comandos útiles para inspeccionar Service Worker y eventos Push en Android:`);
        console.log(`   adb logcat -s chromium:I`);
        console.log(`   chrome://inspect/#devices  (Abrir en Chrome Desktop para DevTools remoto)`);
    } catch {
        console.log(`ℹ️  'adb' no se encontró en el PATH del sistema.`);
        console.log(`💡 Si deseas depurar notificaciones Push en un dispositivo Android físico por USB/Wi-Fi:`);
        console.log(`   1. Instala Android Platform Tools (adb) y activa Depuración por USB.`);
        console.log(`   2. Ejecuta: adb devices`);
        console.log(`   3. Filtra logs de Chromium/Service Worker con: adb logcat -s chromium:I`);
        console.log(`   4. O inspecciona el Service Worker desde Chrome Desktop en: chrome://inspect/#devices`);
    }
}

console.log(`🚀 Iniciando Auditoría de Diagnóstico SmartEval (Visibilidad de Evaluaciones y Archivos + Push)...`);

// 1. Resumen de Evaluaciones por estado de visibilidad
runPsql(
    '1. Resumen de Evaluaciones por Estado de Visibilidad (tabla_evaluacion)',
    `SELECT
        e.estado AS estado_evaluacion,
        COUNT(e.id) AS total_evaluaciones,
        COUNT(DISTINCT e.ref_curso) AS total_cursos
     FROM public.tabla_evaluacion e
     GROUP BY e.estado
     ORDER BY e.estado;`
);

// 1b. Detalle de Evaluaciones y sus Archivos
runPsql(
    '1b. Detalle de Evaluaciones con Conteo de Archivos por Visibilidad',
    `SELECT
        e.id,
        LEFT(e.titulo, 25) AS evaluacion,
        e.estado AS estado_evaluacion,
        c.codigo AS curso,
        COUNT(a.id) AS total_archivos,
        COUNT(CASE WHEN a.estado_visibilidad = 'VISIBLE' THEN 1 END) AS archivos_visibles,
        COUNT(CASE WHEN a.estado_visibilidad = 'OCULTO' THEN 1 END) AS archivos_ocultos,
        COUNT(CASE WHEN a.estado_visibilidad = 'PROGRAMADO' THEN 1 END) AS archivos_programados
     FROM public.tabla_evaluacion e
     JOIN public.tabla_curso c ON c.id = e.ref_curso
     LEFT JOIN public.tabla_archivo a ON a.ref_evaluacion = e.id
     GROUP BY e.id, e.titulo, e.estado, c.codigo
     ORDER BY e.estado DESC, e.created_at DESC
     LIMIT 15;`
);

// 1c. Verificación de consistencia de dependencias: Archivos VISIBLE con evaluación OCULTO
runPsql(
    '1c. Auditoría de Dependencias (Archivos VISIBLE dentro de evaluaciones OCULTO)',
    `SELECT
        a.id AS id_archivo,
        LEFT(a.nombre, 30) AS nombre_archivo,
        a.estado_visibilidad AS estado_archivo,
        e.id AS id_evaluacion,
        LEFT(e.titulo, 30) AS evaluacion,
        e.estado AS estado_evaluacion
     FROM public.tabla_archivo a
     JOIN public.tabla_evaluacion e ON e.id = a.ref_evaluacion
     WHERE a.estado_visibilidad = 'VISIBLE' AND e.estado = 'OCULTO';`
);

// 2. Resumen de archivos por estado_visibilidad
runPsql(
    '2. Resumen de Archivos por Estado de Visibilidad (tabla_archivo)',
    `SELECT
        estado_visibilidad,
        es_contexto_ia,
        COUNT(*) AS total,
        COUNT(fecha_disponibilidad) AS con_fecha_programada
     FROM public.tabla_archivo
     GROUP BY estado_visibilidad, es_contexto_ia
     ORDER BY estado_visibilidad, es_contexto_ia;`
);

// 2b. Detalle de archivos programados pendientes o vencidos
runPsql(
    '2b. Archivos en estado PROGRAMADO (Verificación de revelación automática)',
    `SELECT
        a.id,
        LEFT(a.nombre, 35) AS nombre,
        a.tipo_documento,
        a.estado_visibilidad,
        a.fecha_disponibilidad,
        e.estado AS estado_evaluacion,
        CASE WHEN a.fecha_disponibilidad <= NOW() THEN 'VENCIDO (Listo para revelar)' ELSE 'FUTURO (En espera)' END AS estado_revelacion
     FROM public.tabla_archivo a
     JOIN public.tabla_evaluacion e ON e.id = a.ref_evaluacion
     WHERE a.estado_visibilidad = 'PROGRAMADO'
     ORDER BY a.fecha_disponibilidad ASC
     LIMIT 15;`
);

// 3. Listado de suscripciones Web Push activas cruzadas con tabla_usuario
runPsql(
    '3. Suscripciones Web Push Activas (tabla_push_subscription + tabla_usuario)',
    `SELECT
        u.correo,
        u.rol,
        LEFT(ps.endpoint, 45) || '...' AS endpoint_prefix,
        LEFT(COALESCE(ps.user_agent, 'N/A'), 40) AS user_agent,
        ps.created_at
     FROM public.tabla_push_subscription ps
     LEFT JOIN public.tabla_usuario u ON u.id = ps.ref_usuario
     ORDER BY ps.created_at DESC
     LIMIT 20;`
);

// 4. Últimas 10 notificaciones emitidas en tabla_notificacion
runPsql(
    '4. Últimas 10 Notificaciones Emitidas (tabla_notificacion)',
    `SELECT
        n.tipo_evento,
        LEFT(n.titulo, 38) AS titulo,
        u.correo AS destinatario,
        n.leido,
        n.created_at
     FROM public.tabla_notificacion n
     LEFT JOIN public.tabla_usuario u ON u.id = n.ref_usuario
     ORDER BY n.created_at DESC
     LIMIT 10;`
);

// 5. Comprobar conectividad ADB si aplica
checkAdbDevices();

console.log(`\n✅ Diagnóstico finalizado.`);
