## Why

Fase 1 del maestro (§9.2, §11, §15): las noches y sus etapas ya llegan a PostgreSQL, pero no hay forma de leerlas ni de verlas.

## What Changes

- `GET /v1/sleep/sessions`: noches de una pulsera con sus etapas.
- Sección "Sueño" en la vista diaria de la web.
- Fuera de alcance: resúmenes por semana y mes, app móvil, interpretación de los valores. Solo probado con datos simulados.

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `api-sleep`: lectura de noches propias.
- `web-sleep`: sueño del día en la web.

### Modified Capabilities

(ninguna)

## Impact

- `packages/contracts/src/sleep.ts`, `apps/api/src/sleep/`, `apps/web/src`.
- Sin migraciones ni dependencias nuevas.
