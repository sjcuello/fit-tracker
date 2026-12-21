## Why

La exportación existe solo en la web (`data-export`). La Fase 4 pide exportación de datos propios; desde el teléfono también hace falta, incluso sin cuenta.

## What Changes

- App, Ajustes: "Exportar datos del teléfono" arma un JSON con lo que la pulsera dejó en el teléfono y abre el diálogo de compartir del sistema. Funciona sin cuenta y sin red.
- Formato: `schemaVersion: 1`, fecha de exportación, pulseras (id, modelo, firmware, alta; **sin dirección ni nombre**, que la identifican), y los minutos y noches con la misma forma que toma la API, con cada valor ausente como `null` explícito (nunca 0). Reutiliza la conversión del outbox.
- Los datos simulados quedan afuera (otra base).
- Dependencias nuevas, aprobadas por Santiago (2026-12-20): `expo-file-system` y `expo-sharing` (módulos oficiales de Expo SDK 58).
- Fuera de alcance: importar; armar el archivo por partes (hoy se arma en memoria, marcado con `ponytail:`).

## Capabilities

### New Capabilities
- `app-export`: exportar desde la app lo guardado en el teléfono.

### Modified Capabilities
- Ninguna.

## Impact

- `packages/storage/src/local-export.ts` (con prueba), `packages/storage/src/outbox.ts` (exporta la conversión), `apps/mobile/Settings.tsx`, `apps/mobile/package.json` y `app.json` (plugin de `expo-sharing`), `pnpm-lock.yaml`. `android/` se regenera con `expo prebuild`.
