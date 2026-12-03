# Delta Spec: auth-access

## ADDED Requirements

### Requirement: Auto-curación segura de perfil sintético con fallback ESTUDIANTE
Cuando un usuario autenticado carece de registro en `tabla_usuario` y de `user_metadata.rol`, `AuthService.getUserProfile` y `serverAuth.getAuthenticatedUserProfile` DEBEN (SHALL) asignar el rol de respaldo `'ESTUDIANTE'` y nunca `'DOCENTE'`.

#### Scenario: Perfil sintético sin metadata de rol no eleva privilegios
- **WHEN** `AuthService.getUserProfile` o `serverAuth.getAuthenticatedUserProfile` construye un perfil sintético para un usuario sin fila en `tabla_usuario` y sin `user_metadata.rol`
- **THEN** el rol asignado por defecto es `'ESTUDIANTE'`.

### Requirement: Cierre de deuda DEBT-AUTH-02 en tabla_usuario
Las políticas RLS de `public.tabla_usuario` DEBEN (SHALL) restringir lectura, inserción, actualización y eliminación por identidad y rol usando `fn_es_admin` y `fn_rol_usuario`, impidiendo la auto-elevación de privilegios.

#### Scenario: Bloqueo de auto-elevación de rol vía PostgREST
- **WHEN** un usuario autenticado intenta insertar o actualizar su propia fila en `tabla_usuario` cambiando la columna `rol`
- **THEN** PostgreSQL rechaza la mutación mediante las políticas RLS de `tabla_usuario`.
