## Why

El límite de lotes por usuario (`SYNC_BATCHES_PER_MINUTE`, change `api-gaps`) quedó en 120 por minuto con el supuesto de que "una semana de atraso son unos 25 lotes". En el moto g84 (2026-12-28), después de días con la API apagada, 2909 datos fueron 141 lotes: cada lectura de la pulsera arma su propio lote, unos 100 por día. El envío se cortó en el lote 121 con 429 y hubo que tocar "Enviar" de nuevo un minuto después. Con la subida cada 4 h (`upload-every-4h`) y la nube por delante (ADR 0013, `docs/research/2026-12-23-hosting.md`), ponerse al día después de varios días sin red tiene que entrar en un solo envío.

## What Changes

- El valor por defecto de `SYNC_BATCHES_PER_MINUTE` pasa de 120 a 1000 (`apps/api/src/config.ts`), con el comentario corregido.
- La spec `api-sync` fija que el límite por defecto alcanza para una semana de atraso.
- Sin cambios: el 429 con `Retry-After`, la ventana de un minuto en memoria y su `ponytail:`, la variable sigue siendo configurable.

## Capabilities

### New Capabilities

- Ninguna.

### Modified Capabilities

- `api-sync`: el límite por defecto alcanza para una semana de atraso.

## Impact

- `apps/api/src/config.ts`. El contenedor de la API recompila al guardar; `.env` no fija la variable, así que rige el nuevo valor.
- Un token robado puede mandar más lotes por minuto: con dos usuarios y lotes de 512 KiB como máximo, se acepta.
