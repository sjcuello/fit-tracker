## Why

La exportación existe solo en la web (`data-export`). La Fase 4 pide exportación de datos propios; desde el teléfono también hace falta, incluso sin cuenta.

## What Changes

- App, Ajustes: "Exportar mis datos" genera un JSON con lo guardado en el teléfono (mismo formato versionado que la web cuando aplique) y lo comparte con el diálogo del sistema.
- Ausente es `null`, nunca 0; sin identificadores de la pulsera en claro.
- Fuera de alcance: importar.

## Capabilities

### New Capabilities
- `app-export`: exportar desde la app lo guardado en el teléfono.

### Modified Capabilities
- Ninguna.

## Impact

- `apps/mobile`, posiblemente `packages/storage`. Puede necesitar una dependencia para compartir archivos (se pide antes).
