## Why

La app leía solo las últimas 24 horas, y desde la pantalla de diagnóstico, con un escaneo previo. Si el teléfono pasaba más de un día lejos de la pulsera, esos datos se perdían. Es la base de la lectura en segundo plano.

## What Changes

- Lectura desde la última vez, con un máximo de 7 días y 2 horas de solapamiento.
- Botón "Actualizar" en "Mis datos": lee la pulsera vinculada sin escanear y, si hay sesión, envía.
- Una sola conexión a la vez con la pulsera.
- Fuera de alcance: segundo plano, Wi-Fi, escrituras nuevas en la pulsera.

Reutilización: usa los parsers ya portados; no agrega código de terceros.

## Capabilities

### New Capabilities

- `band-reading`: lectura de lo que la pulsera guardó desde la última vez.

### Modified Capabilities

- `mobile-sync-real`: "Actualizar" también envía, porque la persona lo pide al tocarlo.

## Impact

- `packages/storage/src/band-reading.ts`, `apps/mobile` (`band.ts`, `App.tsx`, `DayScreen.tsx`).
- Sin migraciones ni dependencias nuevas.
