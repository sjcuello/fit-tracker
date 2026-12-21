## Why

El maestro (§11.5, pantalla de dispositivo) pide un botón para desvincular la pulsera que haga confirmar las consecuencias, y hoy no existe: la única forma de soltar la pulsera es borrar los datos de la app.

## What Changes

- Ajustes muestra la pulsera vinculada y un botón "Desvincular la pulsera", con un diálogo que explica qué pasa antes de hacerlo.
- Desvincular es local: borra la clave de la sesión con la pulsera (guardada en el Keystore), así que la app deja de leerla, en primer plano y en segundo plano. No escribe nada en la pulsera.
- Lo ya leído queda en el teléfono y se sigue enviando; la pulsera sigue registrada en la cuenta.
- Para volver a vincularla (con esta app u otra) hay que resetear la pulsera desde su menú, como el primer vínculo.

## Capabilities

### New Capabilities
- `band-unpair`: soltar la pulsera desde la app con las consecuencias a la vista.

### Modified Capabilities
- Ninguna.

## Impact

`apps/mobile` (Ajustes y `band.ts`). Sin cambios en la API ni en la base del teléfono.
