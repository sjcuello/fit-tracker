## Why

`workout-details` nombra solo los tipos confirmados contra la pantalla de la pulsera (140). Confirmar cada deporte con un entrenamiento real no escala: hay unos 100 códigos. Las unidades ya no dependen del tipo (calorías en kcal y distancia en metros son los mismos campos para todos), así que lo único que cambia entre deportes es el nombre del código. La tabla de Gadgetbridge coincide con los dos códigos que probamos en la Band 10 (2 = caminata al aire libre, 140 = fuerza).

## What Changes

- El tipo de entrenamiento se nombra con la tabla de códigos de Gadgetbridge (revisión `b7bbf2c3b`), con nombres en español propios; 140 queda "Levantamiento de pesas", como lo muestra la pulsera.
- Un código fuera de la tabla dice "Tipo desconocido (código N)"; sin código, "Tipo sin dato".
- Procedencia registrada en `docs/REUSE_MATRIX.md` y `docs/third-party.md`.

## Capabilities

### New Capabilities

### Modified Capabilities
- `workout-details`: el tipo sale de la tabla de códigos, no solo de los confirmados.

## Impact

`packages/contracts/src/workouts.ts` y su test. La app y la web ya usan `workoutName`: no cambian.
