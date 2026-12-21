## Why

El maestro (§11, Web) pide mostrar el estado de sincronización y la última actualización. Con `GET /v1/sync/status` (change `api-gaps`) la web puede decir cuándo llegó lo último de cada pulsera.

## What Changes

- Sección plegable "Sincronización" en el dashboard: por pulsera, la última subida (fecha y hora local, lotes recibidos), un aviso si no llega nada hace más de 6 h, y por fuente el último minuto y el fin de la última noche.
- Se lee al abrir la sección, no al cargar la página ni periódicamente.
- Lo que nunca llegó dice "Todavía no subió datos." o "sin datos", nunca 0.

## Capabilities

### New Capabilities
- `web-sync-status`: estado de recepción por pulsera en la web.

### Modified Capabilities
- Ninguna.

## Impact

- `apps/web`: `sync.ts` (texto, con prueba), `SyncSection.tsx`, `api.ts`, `App.tsx`, `style.css`; `localDateTime` en `day.ts` (lo usa también `devices.ts`).
- Depende de `api-gaps`.
