## 1. Implementación

- [x] 1.1 Contratos `syncStatusSchema` y `sleepNightDetailSchema`, con prueba
- [x] 1.2 `GET /v1/devices/:id`
- [ ] 1.3 `PATCH /v1/devices/:id` — **pendiente del OK de Santiago**: el maestro solo nombra `nickname` como editable y `devices` no tiene esa columna; hace falta una migración (`ALTER TABLE devices ADD COLUMN nickname text`) que no se aplica sin autorización (una columna sin migración rompe la API de desarrollo)
- [x] 1.4 `GET /v1/sync/status`
- [x] 1.5 `GET /v1/sleep/sessions/:id`
- [x] 1.6 Límite de lotes por usuario y minuto (`SYNC_BATCHES_PER_MINUTE`, en memoria, `ponytail:`)

## 2. Verificación

- [x] 2.1 Integración (`test/status.itest.ts`): A vs B, 404, 400, 401 y 429; lista de rutas de OpenAPI actualizada
- [x] 2.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration` (Postgres descartable), `openspec validate api-gaps`
