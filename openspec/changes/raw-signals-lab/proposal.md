## Why

La Fase 6 del maestro: laboratorio de señales crudas (RRI, acelerómetro) y algoritmos extendidos, después de la Fase 4.

## What Changes

- RRI en ventana activa y SQI (Huawhoop); acelerómetro crudo (DvLite, referencia Band 9). Solo con evidencia de capacidad en la Band 10.
- Detrás de un flag experimental y opt-in; almacenamiento crudo local acotado; medir batería, RAM y disco.
- Sin subir la señal cruda a la nube automáticamente.

## Capabilities

### New Capabilities
- `raw-signals-lab`: señales crudas experimentales, opt-in.

### Modified Capabilities
- Ninguna.

## Impact

- `packages/protocols`, `apps/mobile`, `docs/DEVICE_CAPABILITIES.md`.
