## Why

El maestro (§11.5, pantalla de dispositivo) pide ver el estado de la pulsera: batería, último contacto, firmware, capacidades detectadas y "sincronizar ahora". La tarjeta "Pulsera" de Ajustes solo decía "vinculada" y tenía el botón de desvincular.

## What Changes

- Cada lectura pide también la información del producto (`0x01/0x07`, solo lectura) y guarda el firmware y la cantidad de servicios y comandos en `local_devices`. El número de serie que viene en la misma respuesta no se guarda.
- La tarjeta muestra batería, última lectura, firmware y capacidades, y tiene "Leer ahora".
- `upsertDevice` conserva el firmware y las capacidades conocidos cuando una lectura no los trae.

## Capabilities

### New Capabilities
- `band-settings-card`: el estado de la pulsera en Ajustes.

### Modified Capabilities
- Ninguna.

## Impact

`apps/mobile` (`band.ts`, `BandCard.tsx`) y `packages/storage` (`upsertDevice`). Sin cambios en la API.
