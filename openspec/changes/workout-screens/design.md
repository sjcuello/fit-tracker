## Contexto

`workout.ts` (protocolos) lee la cantidad, los totales y los datos por entrenamiento; el estado 100000 cuenta como bien. El #4 dio 797 s, 441 pasos, 280 m, FC 76–108 y un valor 41 de calorías sin unidad confirmada. Queda `experimental` en `DEVICE_CAPABILITIES.md`.

## Decisiones (a confirmar al implementar)

- La unidad de las calorías se fija con la pantalla de resumen, como se hizo con las del día (cal en minutos, 208 kcal).
- Un entrenamiento es un registro más del lote (`type: 'workout'`), con revisión, igual que las noches.
- La tabla en PostgreSQL necesita migración y el OK de Santiago antes de entrar a la entidad (una columna sin migración rompe la API de desarrollo).
- El tipo de actividad, si la pulsera lo da, se muestra solo si se pudo mapear; si no, "actividad".

## Riesgos

- Un solo entrenamiento comparado no alcanza para todos los tipos de actividad: se anota cuál se probó.
