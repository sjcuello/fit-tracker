## Why

La auditoría contra el maestro (§9.2 y §12) encontró endpoints prioritarios que todavía no existen (`GET/PATCH /v1/devices/:id`, `GET /v1/sync/status`, `GET /v1/sleep/sessions/:id`) y que la ingesta no tiene límite por identidad.

## What Changes

- `GET /v1/devices/:id`: el dispositivo propio; el de otro usuario o uno inexistente dan el mismo 404.
- `PATCH /v1/devices/:id`: **pendiente**. Lo único editable que nombra el maestro (§7.3) es el `nickname`, y la tabla `devices` no tiene esa columna. Agregarla necesita una migración y el OK de Santiago.
- `GET /v1/sync/status`: por cada dispositivo propio, cantidad de lotes, ACK del último lote y, por fuente, el último minuto y el fin de la última noche guardados. Lo que nunca llegó queda ausente.
- `GET /v1/sleep/sessions/:id`: la noche con sus etapas, con la misma forma que la lista más `deviceId` y `source`.
- Límite de lotes por usuario y por minuto en `POST /v1/sync/batches` (en memoria, por instancia), con 429 y `Retry-After` por el filtro de errores existente.

## Capabilities

### New Capabilities
- Ninguna.

### Modified Capabilities
- `api-devices`: lectura de un dispositivo propio por id.
- `api-sync`: estado de recepción y límite de lotes por usuario.
- `api-sleep`: lectura de una noche por id.

## Impact

- `packages/contracts`: `syncStatusSchema`, `sleepNightDetailSchema`.
- `apps/api`: controladores y servicios de devices, sync y sleep; `SleepSessionNotFoundError`; variable `SYNC_BATCHES_PER_MINUTE` (opcional, 120 por defecto).
- Sin migraciones ni dependencias nuevas.
