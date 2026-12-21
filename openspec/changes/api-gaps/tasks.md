## 1. Implementación

- [x] 1.1 Contratos `syncStatusSchema` y `sleepNightDetailSchema`, con prueba
- [x] 1.2 `GET /v1/devices/:id`
- [x] 1.3 `PATCH /v1/devices/:id`: solo `nickname` (1 a 40 caracteres, `null` lo borra), migración `0006_device_nickname.sql` aplicada en desarrollo con OK de Santiago (2026-12-21); prueba de integración con A vs B, 400 y 401
- [x] 1.4 `GET /v1/sync/status`
- [x] 1.5 `GET /v1/sleep/sessions/:id`
- [x] 1.6 Límite de lotes por usuario y minuto (`SYNC_BATCHES_PER_MINUTE`, en memoria, `ponytail:`)

## 2. Verificación

- [x] 2.1 Integración (`test/status.itest.ts`): A vs B, 404, 400, 401 y 429; lista de rutas de OpenAPI actualizada
- [x] 2.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration` (Postgres descartable), `openspec validate api-gaps`
