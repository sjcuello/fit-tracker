# user-preferences Specification

## Purpose
TBD - created by archiving change app-design. Update Purpose after archive.

## Requirements

### Requirement: Tema por usuario en la API

La API MUST guardar por usuario una preferencia `theme` con valores `system`, `light` o `dark`, por defecto `system`, y exponerla en `GET /v1/me/preferences` y `PUT /v1/me/preferences`, solo para el usuario del token.

#### Scenario: Usuario nuevo
- **WHEN** un usuario sin preferencia pide `GET /v1/me/preferences`
- **THEN** recibe `{ "theme": "system" }`

#### Scenario: Cambio
- **WHEN** envía `PUT /v1/me/preferences` con `{ "theme": "dark" }`
- **THEN** la respuesta y las lecturas siguientes, desde cualquier cliente, dan `dark`

#### Scenario: Valor inválido
- **WHEN** envía un tema que no es `system`, `light` ni `dark`
- **THEN** responde 400 sin cambiar nada

#### Scenario: Sin sesión
- **WHEN** el pedido no trae un token válido
- **THEN** responde 401
