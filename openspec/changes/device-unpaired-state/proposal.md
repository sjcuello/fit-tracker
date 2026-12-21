## Why

Desvincular la pulsera (`band-unpair`) es solo local: la API no se entera, y el maestro (§9, `DevicesModule`) pide una desvinculación lógica también del lado del servidor. Además, la web no mostraba el apodo que se puede poner desde `api-gaps`.

## What Changes

- `devices.unpaired_at` (migración `0008`): cuándo se desvinculó; NULL = vinculada. Los datos se quedan y pueden seguir llegando (el teléfono sube lo que ya leyó).
- `PATCH /v1/devices/:id` acepta `paired` además de `nickname` (al menos uno): `false` guarda la primera fecha, `true` la borra. El dispositivo devuelve `unpairedAt` cuando hay.
- La app lo avisa al desvincular y al volver a vincular, si hay cuenta y conexión; si no, solo queda en el registro.
- La web muestra el apodo en el selector de pulseras y "(desvinculada)" cuando corresponde.

## Capabilities

### New Capabilities
- `device-unpaired-state`: la desvinculación visible en la API y la web.

### Modified Capabilities
- Ninguna.

## Impact

`infra/db/migrations/0008_device_unpaired.sql`, `packages/contracts` (`devices.ts`), `apps/api` (dispositivos), `apps/mobile` (`band.ts`, `api.ts`) y `apps/web` (`devices.ts`).
