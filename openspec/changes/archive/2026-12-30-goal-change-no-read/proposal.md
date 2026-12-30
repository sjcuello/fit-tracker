## Why

Con la conexión permanente, la app lee la pulsera con cada aviso `07/0f` (change `band-live-workout`): al terminar un entrenamiento llega con `01:08`. El 29/12, al cambiar objetivos en la pulsera, llegó `07/0f` con `01:03` (`DEVICE_CAPABILITIES.md`, prueba de objetivos), y la app hizo una lectura de más: sin daño, pero gasta batería y BLE. Los objetivos ya llegan por su propio aviso (`0x37/0x01`). Pendiente anotado en `band-goals-research`; Santiago pidió resolverlo (30/12).

## What Changes

- Con `07/0f` `01:03`, la app solo lo anota en el registro ("objetivos cambiados, sin lectura") y no lee.
- Cualquier otro valor de `07/0f` sigue leyendo como hasta ahora: solo se conocen `01:08` y `01:03`, y otro valor puede traer datos nuevos.

## Impact

- `apps/mobile/band.ts`, en el manejo de avisos de la conexión permanente.
- Spec `band-goals`: requisito nuevo.
- Hardware: `unverified` hasta cambiar un objetivo en la pulsera con la conexión permanente y ver en el registro "sin lectura" y ninguna lectura a esa hora. Es solo escucha: no escribe a la pulsera.
