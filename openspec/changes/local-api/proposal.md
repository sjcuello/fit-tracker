## Why

Fase 1 del maestro (§4, §9, §12, §15): los lotes del outbox necesitan un destino local donde probar idempotencia y ownership antes de pensar en la nube. ADR 0007.

## What Changes

- PostgreSQL 17 en Docker Compose, solo en loopback.
- Runner de migraciones SQL y primera migración (`users`, `devices`); usuarios sintéticos.
- `apps/api` con NestJS: health, `GET /v1/me`, `POST`/`GET /v1/devices`, OpenAPI en `/docs`.
- Autenticación de desarrollo con tokens firmados.
- Contratos de dispositivo, usuario y error en `packages/contracts`.
- Fuera de alcance: ingesta de lotes y lectura de métricas (change siguiente), API en Docker, simulador, web, AWS. No se usan datos reales.

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `api-identity`: quién puede usar la API.
- `api-devices`: registro y listado de dispositivos propios.
- `db-migrations`: evolución del esquema de PostgreSQL.

### Modified Capabilities

(ninguna)

## Impact

- `apps/api/`, `infra/db/`, `docker-compose.yml`, `packages/contracts/src/devices.ts`, scripts de la raíz.
- Dependencias nuevas aprobadas, solo en `apps/api`. `@scarf/scarf` (telemetría de instalación de Swagger UI) queda bloqueada en `pnpm-workspace.yaml`.
