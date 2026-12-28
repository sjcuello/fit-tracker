## 1. Cambio

- [x] 1.1 `SYNC_BATCHES_PER_MINUTE` por defecto a 1000 y comentario corregido

## 2. Verificación

- [x] 2.1 `pnpm --filter @fit-tracker/api test`, `pnpm typecheck`, `pnpm lint` y `openspec validate api-batch-limit`
- [ ] 2.2 La próxima vez que el teléfono tenga más de 120 lotes pendientes, un solo "Enviar" los manda todos
