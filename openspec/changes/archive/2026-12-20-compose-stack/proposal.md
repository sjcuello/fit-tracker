## Why

El gate de la Fase 1 (maestro §4.1, §15) pide un `docker compose up` reproducible con los comandos documentados.

## What Changes

- `Dockerfile` y servicios `api` y `web` en Compose, con recarga al guardar.
- `PUBLISHED_ON_LOOPBACK`: mantiene el login de desarrollo en un contenedor publicado solo en la propia máquina.
- El proxy de la web conserva el `Host` original, que el login controla.
- `pnpm simulate` entra por el login de desarrollo: ya no necesita compilar la API en la Mac.
- `README.md`.
- Fuera de alcance: imagen de producción, acceso desde la red local, E2E automatizado.

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `local-stack`: entorno de desarrollo reproducible.

### Modified Capabilities

(ninguna en `openspec/specs`; amplía `dev-login`, todavía sin archivar)

## Impact

- `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `apps/api` (configuración y login), `apps/web/vite.config.ts`, `packages/simulator/src/cli.ts`.
- Sin dependencias externas nuevas. Imagen base `node:24-alpine` fijada por digest.
