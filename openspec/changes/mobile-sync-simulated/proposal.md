## Why

Fases 1 y 2 del maestro (§8, §15): el outbox se probó con un proceso de Node; falta enviar desde el teléfono, con sus cortes reales.

## What Changes

- Botón "Enviar" en la pantalla de datos simulados.
- `retryNow` en `packages/storage`: un envío pedido a mano no espera el backoff.
- `install:phone`: app con el código incluido, que abre sin Metro.
- Fuera de alcance: **enviar datos reales**, envío automático o en segundo plano, login real, Wi-Fi.

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `mobile-sync-simulated`: envío de datos simulados desde el teléfono.

### Modified Capabilities

(ninguna en `openspec/specs`; amplía `sync-outbox`, todavía sin archivar)

## Impact

- `apps/mobile`, `packages/storage/src/outbox.ts`, `README.md`.
- Sin dependencias externas nuevas.
