## Why

Lo medido ya queda en el teléfono, pero no hay forma de subirlo sin riesgo de perder o duplicar datos. El maestro (§8) pide lotes inmutables e idempotentes; fijar el contrato primero evita que la app y la API diverjan. ADR 0006.

## What Changes

- Nuevo `packages/contracts`: esquemas del lote y del ACK, límites y `canonicalJson`.
- Outbox en `packages/storage`: `queueBatches`, `sendBatches`, `requeue`.
- Esquema local v2: ids UUID, fuente `huawei_history`, `queued_revision`, `next_attempt_at`.
- Corrección: un cambio solo en las etapas de una noche ahora es una revisión nueva; antes no se habría sincronizado.
- Fuera de alcance: API, transporte HTTP, autenticación, disparo periódico, retención de lotes confirmados.

## Capabilities

### New Capabilities

- `sync-contract`: formato compartido del lote de sincronización.
- `sync-outbox`: cola durable de lotes en el teléfono.

### Modified Capabilities

(ninguna)

## Impact

- `packages/contracts/` (nuevo), `packages/storage/`, `apps/mobile/localDatabase.ts`.
- Dependencia nueva aprobada: `zod`.
- La próxima apertura de la app migra la base local a v2.
