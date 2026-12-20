# api-identity Specification

## Purpose
Que cada pedido actúe solo en nombre del usuario que demuestra su token.

## Requirements

### Requirement: Token verificado

La API SHALL exigir en toda ruta, salvo `/health`, un token con firma, emisor, audiencia y vencimiento válidos de un usuario provisto, y MUST responder 401 en cualquier otro caso.

#### Scenario: Token sin firma
- **WHEN** llega un token con `alg: none`
- **THEN** la respuesta es 401

#### Scenario: Usuario no provisto
- **WHEN** el token es válido pero no hay un usuario local para él
- **THEN** la respuesta es 401

### Requirement: Modo dev fuera de producción

La API MUST negarse a arrancar en producción con la autenticación de desarrollo.

#### Scenario: Arranque en producción
- **WHEN** `NODE_ENV=production` y `AUTH_MODE=dev`
- **THEN** el proceso termina con un error de configuración

### Requirement: Errores sin datos

La API SHALL responder los errores con código y `requestId`, y MUST NOT incluir los valores recibidos ni detalles de la base.

#### Scenario: Campo inválido
- **WHEN** un campo no cumple el contrato
- **THEN** la respuesta 400 nombra el campo y no repite su valor
