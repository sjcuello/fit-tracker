## Why

Al archivar `health-connect-workouts` quedó abierta su tarea 1.10: que un entrenamiento nuevo llegue a Health Connect solo, con el teléfono bloqueado y la pantalla apagada. De esa prueba dependía pasar el ADR 0015 de "propuesto" a "aceptado" (tarea 0.2). La prueba se hizo el 30/12.

## What Changes

- Registrar la prueba física en `docs/DEVICE_CAPABILITIES.md` (entrada del registro y fila de la matriz) y en `docs/PROGRESS.md`.
- Pasar el ADR 0015 a "aceptado" con la fecha y el motivo.
- No cambia código. La corrección que la prueba necesitó (un entrenamiento rechazado por la pulsera con 123001 cortaba la lectura de todos) va en el change `band-live-workout`, tarea 2.5, porque es de la lectura de entrenamientos.

El trabajo no está en el maestro: el ADR 0015 ya cambió su §53 para admitir Health Connect como destino.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

Ninguna. Es solo documentación: `skip_specs: true`.

## Impact

- `docs/adr/0015-health-connect.md`, `docs/DEVICE_CAPABILITIES.md`, `docs/PROGRESS.md`.
- Hardware: prueba con la Band 10 y el moto g84 de Santiago, hecha con él. Siguen `blocked/unverified` las tareas 2.4 y 3.3 de `health-connect-workouts`, y `blocked` la iteración 5 (iPhone, necesita autorización de Santiago).
- Reutilización: ninguna nueva; las filas de Health Connect de `docs/REUSE_MATRIX.md` no cambian.
