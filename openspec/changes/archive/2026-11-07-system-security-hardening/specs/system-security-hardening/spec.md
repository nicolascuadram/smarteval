# Spec Delta: system-security-hardening

## Purpose

Define y hace cumplir las políticas normativas de seguridad, protección de datos, aislamiento multi-inquilino mediante Row Level Security (RLS), mitigación de escalación de privilegios en funciones de base de datos y control de dependencias para toda la plataforma SmartEval.

## ADDED Requirements

### Requirement: Cobertura universal de Row Level Security (RLS) en esquemas públicos
Todas las tablas del esquema público de PostgreSQL DEBEN (SHALL) tener habilitado Row Level Security (`ENABLE ROW LEVEL SECURITY`) y contar con políticas explícitas y restrictivas para operaciones SELECT, INSERT, UPDATE y DELETE, impidiendo el acceso anónimo o no autorizado a través de PostgREST.

#### Scenario: Acceso no autenticado a datos vectoriales o de configuración
- **WHEN** un cliente HTTP anónimo o no autenticado intenta consultar directamente `tabla_vector`, `tabla_configuracion` o `tabla_registro` vía la API REST de Supabase
- **THEN** PostgreSQL y Supabase bloquean la petición retornando una respuesta vacía o denegación de acceso HTTP 401/403.

#### Scenario: Acceso de servicio seguro con rol administrativo
- **WHEN** el backend (`ai-service` o BFF Astro) consulta `tabla_vector`, `tabla_configuracion` o `tabla_registro` autenticado con `service_role`
- **THEN** la base de datos permite la lectura y escritura conforme a los privilegios de servicio asignados.

### Requirement: Sanitización de entorno de ejecución en funciones SECURITY DEFINER
Toda función almacenada definida con la cláusula `SECURITY DEFINER` DEBE (SHALL) establecer de forma obligatoria y explícita la directiva `SET search_path = public, pg_temp` para neutralizar vectores de secuestro de ruta de búsqueda (CWE-426).

#### Scenario: Ejecución de función de aprovisionamiento de usuario
- **WHEN** un nuevo usuario se registra y se dispara el trigger asociado a `handle_new_user`
- **THEN** la función se ejecuta estrictamente en el contexto del esquema `public` y `pg_temp`, impidiendo la inyección o resolución de objetos maliciosos desde esquemas secundarios.

#### Scenario: Ejecución de funciones de verificación de docentes o archivos destacados
- **WHEN** el sistema invoca `fn_es_docente_autorizado` o `fn_asignar_archivo_destacado` con privilegios de definidor
- **THEN** la resolución de operadores, tipos y tablas se confina estrictamente a las rutas seguras configuradas en la cabecera de la función.

### Requirement: Umbral de cero vulnerabilidades críticas o altas en dependencias
El sistema DEBE (SHALL) mantener una política de cero vulnerabilidades conocidas de severidad crítica o alta en dependencias de producción del frontend (Astro/Node) y backend (FastAPI/Python).

#### Scenario: Verificación automatizada de dependencias en build
- **WHEN** se ejecuta la suite de auditoría (`pnpm run audit` o pipelines de release)
- **THEN** los analizadores de composición de software (`pnpm audit` y `pip-audit`) validan que no existan vulnerabilidades activas con severidad crítica o alta en el grafo de dependencias de producción.

### Requirement: Auditoría automatizada y detección estática de credenciales
El repositorio DEBE (SHALL) contar con mecanismos de verificación estática automatizados para auditar el esquema de base de datos, políticas RLS, dependencias y prevenir la fuga de secretos o credenciales en archivos rastreados.

#### Scenario: Detección estática en pre-entrega
- **WHEN** un desarrollador o agente ejecuta `pnpm run audit`
- **THEN** el orquestador corre concurrentemente las auditorías de base de datos, secretos, SAST de Python y SCA de librerías, reportando el estatus de cumplimiento de cada vector.
