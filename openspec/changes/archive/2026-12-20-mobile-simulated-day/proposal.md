## Why

Fase 1 del maestro (§15): la app debe mostrar estado y datos del simulador, sin pulsera.

## What Changes

- Pantalla "Datos simulados" en `apps/mobile`: genera hoy y ayer, los guarda y los lee de SQLite.
- Base local separada para lo simulado.
- `readHours` en `packages/storage`: resumen por hora.
- Fuera de alcance: enviar a la API, mostrar datos reales con esta vista, navegación definitiva de la app (maestro §11).

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `mobile-simulated-day`: ver un día simulado en el teléfono.

### Modified Capabilities

(ninguna)

## Impact

- `apps/mobile` (pantalla y apertura de la base), `packages/storage/src/repositories.ts`.
- Sin dependencias externas ni código nativo nuevos.
