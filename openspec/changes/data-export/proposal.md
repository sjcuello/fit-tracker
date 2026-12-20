## Why

Fase 4 del maestro (§9.1 `ExportModule`, §9.2 `GET /v1/export`, §11 "exportar datos" en ajustes, §12 privacidad): los datos ya llegan a PostgreSQL, pero su dueño no tiene forma de llevárselos. También es la red de seguridad antes de cualquier cambio destructivo (§12).

## What Changes

- `GET /v1/export`: un archivo JSON con todo lo propio (cuenta, pulseras, minutos y noches con etapas), solo del usuario del token.
- Botón "Exportar mis datos" en la web, que descarga ese archivo.
- Fuera de alcance: borrado de datos (destructivo, se decide aparte), exportación desde la app móvil, CSV, cifrado del archivo y exportación de la base completa (backups, §12).

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `api-export`: exportación de los datos propios.
- `web-export`: descarga de la exportación desde la web.

### Modified Capabilities

(ninguna)

## Impact

- `packages/contracts/src/export.ts`, `apps/api/src/export/`, `apps/api/src/app.module.ts`, `apps/web/src/api.ts`, `apps/web/src/ExportButton.tsx`, `apps/web/src/App.tsx`.
- Sin migraciones ni dependencias nuevas.
