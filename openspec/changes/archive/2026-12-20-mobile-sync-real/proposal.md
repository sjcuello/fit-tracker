## Why

Fase 2 del maestro (§15): ver en la web lo que midió la pulsera. El envío ya funcionaba, pero solo con datos simulados.

## What Changes

- Pantalla "Mis datos" con lo guardado de la pulsera y envío manual.
- Reglas de qué puede salir y a qué cuenta, en `syncDevice`.
- La API rechaza datos de la pulsera en las cuentas sin contraseña.
- Fuera de alcance: envío automático, Wi-Fi, nube, pantalla de sueño, borrado.

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `mobile-sync-real`: envío de los datos de la pulsera a la API local.

### Modified Capabilities

(ninguna en `openspec/specs`; reemplaza la restricción de solo simulados de `mobile-sync-simulated`, todavía sin archivar)

## Impact

- `apps/mobile`, `packages/storage/src/device-sync.ts`, `apps/api/src/sync`.
- Sin migraciones ni dependencias nuevas.
