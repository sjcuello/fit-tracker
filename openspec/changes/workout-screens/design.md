## Contexto

`workout.ts` (protocolos) lee la cantidad, los totales y los datos por entrenamiento; el estado 100000 cuenta como bien. El #4 dio 797 s, 441 pasos, 280 m, FC 76–108 y un valor 41 de calorías sin unidad confirmada. Queda `experimental` en `DEVICE_CAPABILITIES.md`.

## Decisiones (a confirmar al implementar)

- La unidad de las calorías se fija con la pantalla de resumen, como se hizo con las del día (cal en minutos, 208 kcal).
- Un entrenamiento es un registro más del lote (`type: 'workout'`), con revisión, igual que las noches.
- La tabla en PostgreSQL necesita migración y el OK de Santiago antes de entrar a la entidad (una columna sin migración rompe la API de desarrollo).
- El tipo de actividad, si la pulsera lo da, se muestra solo si se pudo mapear; si no, "actividad".

## Decidido al implementar (21/12)

- Campos: `activityCode` (el tipo de la pulsera, sin nombre todavía), `durationSeconds` (`0x12`), `steps`, `caloriesRaw`, `distanceRaw`, `minHeartRateBpm` y `maxHeartRateBpm`. Calorías y distancia quedan en unidades de la pulsera hasta 0.1. `totalTime` (`0x09`) no se guarda: no se sabe qué mide.
- Una FC de 0 o 255 no es una medición: queda ausente.
- La lista va por inicio y sin paginar: un mes son pocas decenas (marcado `ponytail:`).
- Exportación y "Borrar mis datos" incluyen los entrenamientos, en la API y en el teléfono.

## Riesgos

- Un solo entrenamiento comparado no alcanza para todos los tipos de actividad: se anota cuál se probó.
