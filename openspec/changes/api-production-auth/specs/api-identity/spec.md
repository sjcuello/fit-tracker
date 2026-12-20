## MODIFIED Requirements

### Requirement: Modo dev fuera de producción

La API MUST negarse a arrancar en producción con la autenticación de desarrollo, y MUST terminar con un error de configuración que nombre la variable (sin su valor) ante cualquier combinación inválida de `AUTH_MODE`, `NODE_ENV`, `AUTH_DEV_SECRET` y `PUBLIC_ORIGIN`.

#### Scenario: Arranque en producción
- **WHEN** `NODE_ENV=production` y `AUTH_MODE=dev`
- **THEN** el proceso termina con un error de configuración

#### Scenario: Modo dev sin secreto
- **WHEN** `AUTH_MODE=dev` y falta `AUTH_DEV_SECRET`
- **THEN** el proceso termina con un error que nombra `AUTH_DEV_SECRET`

#### Scenario: Origen público inválido
- **WHEN** `PUBLIC_ORIGIN` tiene un valor que no es un origen HTTPS (http, con ruta o en mayúsculas)
- **THEN** el proceso termina con un error que nombra `PUBLIC_ORIGIN` y no repite el valor

## ADDED Requirements

### Requirement: Modo de producción

Con `AUTH_MODE=password` la API SHALL aceptar solo sesiones del login con contraseña, MUST arrancar con `NODE_ENV=production` sin `AUTH_DEV_SECRET`, y MUST NOT aceptar tokens de desarrollo ni ofrecer atajos de usuarios sintéticos.

#### Scenario: Token de desarrollo en modo password
- **WHEN** llega un token de desarrollo firmado para Alice
- **THEN** la respuesta es 401

#### Scenario: Atajos de desarrollo por terminal
- **WHEN** se corre `token:dev` o `db:seed` con `AUTH_MODE=password`
- **THEN** el comando termina con error sin firmar ni insertar nada
