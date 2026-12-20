## Why

Fase 1 del maestro (§8.3, §9, §12): el outbox ya arma lotes idempotentes, pero ningún servidor los recibe. Hace falta probar de punta a punta que un reintento, una corrección o dos envíos a la vez no pierden ni duplican datos. ADR 0006 y 0007.

## What Changes

- Migración `0002_sync_metrics.sql`: minutos, noches con sus etapas y lotes confirmados.
- `POST /v1/sync/batches` y `GET /v1/sync/batches/:id`.
- `GET /v1/metrics/timeseries`: pasos, FC, FC en reposo y SpO2 por minuto, paginado.
- Outbox: un 404 por pulsera no registrada bloquea el lote en vez de reintentarlo.
- Contrato: rechaza registros repetidos y valores que la base no puede guardar.
- Fuera de alcance: lectura de sueño, agregados por hora o día, calorías y distancia (unidades sin confirmar), transporte HTTP en la app, simulador, web. No se usan datos reales.

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `api-sync`: recepción idempotente de lotes.
- `api-metrics`: lectura de series por minuto.

### Modified Capabilities

(ninguna en `openspec/specs`; amplía `sync-outbox`, todavía sin archivar)

## Impact

- `apps/api/src/sync`, `apps/api/src/metrics`, `infra/db/migrations`, `packages/contracts`, `packages/storage/src/outbox.ts`.
- Sin dependencias externas nuevas; `apps/api` usa `@fit-tracker/storage` solo en los tests.
