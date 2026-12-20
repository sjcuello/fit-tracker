## Why

Fase 1 del maestro (§11, §15): falta ver en un gráfico los datos que ya recorren SQLite, outbox y API. ADR 0008.

## What Changes

- `apps/web`: React + Vite, login de desarrollo y vista diaria de FC y pasos.
- `POST /v1/auth/dev/login`, solo en desarrollo y solo en loopback.
- Fuera de alcance: semana y mes, sueño, web desde el celular, Compose, E2E automatizado, sesión de producción. Solo datos sintéticos.

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `web-day-view`: lectura de un día propio.
- `dev-login`: entrada sin contraseña en desarrollo.

### Modified Capabilities

(ninguna)

## Impact

- `apps/web/`, `apps/api/src/auth/dev-login.controller.ts`, `packages/contracts/src/dev-auth.ts`.
- Dependencias nuevas aprobadas, solo en `apps/web`: `react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `@types/react`, `@types/react-dom`.
