## Why

Fase 1 del maestro (§3.3, §14.1, §15): la web y la sincronización necesitan datos con los que trabajar sin pulsera y sin datos de salud reales.

## What Changes

- `packages/simulator`: generador determinista con semilla y reloj virtual.
- `pnpm simulate <alice|bob> [--days] [--seed] [--no-hrv]`: carga la API local por el mismo camino que la app (SQLite, outbox, HTTP).
- `packages/storage`: guardar minutos y noches acepta la fuente; por defecto sigue siendo la pulsera.
- Fuera de alcance: replay de fixtures, reinicio de pasos (la Band 10 entrega pasos por minuto, no un acumulado), 100 Hz, calorías y distancia (unidades sin confirmar), y mostrar datos simulados en la app.

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `simulator`: datos sintéticos reproducibles.

### Modified Capabilities

(ninguna)

## Impact

- `packages/simulator/`, `packages/storage/src/repositories.ts`, `apps/api/test/sync.itest.ts`, script de la raíz.
- Sin dependencias externas nuevas.
