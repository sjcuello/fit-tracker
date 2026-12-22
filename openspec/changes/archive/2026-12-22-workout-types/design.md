## Context

`workoutName` vive en `packages/contracts` y lo usan la app (Historial) y la web (Día).

## Decisions

1. **Solo números, nombres propios.** De Gadgetbridge (AGPLv3) se toma la correspondencia código → deporte, que es un hecho del protocolo, como el servicio `FE86`; no se copia código. Los nombres en español son nuestros.
2. **Sin marcar en pantalla cuáles se probaron.** La tabla coincidió en los dos códigos probados; marcar cada nombre como "según Gadgetbridge" ensucia la vista. Lo probado queda en `DEVICE_CAPABILITIES.md`. Si un día la pulsera muestra otro nombre para un código, se corrige la tabla.
3. **Desconocido con su código.** Un código fuera de la tabla muestra el número, para poder sumarlo a la tabla.
