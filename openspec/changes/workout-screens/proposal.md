## Why

La app ya lee los entrenamientos de la pulsera (cantidad, totales y el #4 del 21/12), pero solo en Diagnóstico: no se guardan, no suben y no se ven en la app ni en la web. Las unidades de las calorías no están confirmadas, así que mostrar el número hoy podría estar mal por mil.

## What Changes

- **Bloqueado** hasta que Santiago haga un entrenamiento y anote su pantalla de resumen (duración, pasos, distancia, calorías, FC), para confirmar las unidades contra la lectura (`band-metrics-discovery` 1.4).
- Después: guardar cada entrenamiento en el teléfono, subirlo con el contrato de sincronización, un endpoint de lectura con ownership, y una lista con su detalle en la app (Historial) y en la web.
- Lo no medido queda ausente, nunca en 0.

## Capabilities

### New Capabilities
- `workout-screens`: entrenamientos guardados, subidos y visibles.

### Modified Capabilities
- Ninguna.

## Impact

`packages/storage` (tabla local, migración del teléfono), `packages/contracts` (registro `workout`), `apps/api` (tabla, migración con OK de Santiago, endpoint), `apps/mobile` y `apps/web`.
