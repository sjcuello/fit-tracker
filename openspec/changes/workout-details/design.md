## Context

`caloriesRaw` y `activityCode` ya se guardan en el teléfono, se suben y vuelven en `GET /v1/workouts`. Solo falta mostrarlos.

## Decisions

1. **Funciones compartidas en `packages/contracts`**, junto a `kcal()`: `workoutName(code)`, `workoutDuration(seconds)` y `workoutDistance(meters)`. Así la app y la web dicen lo mismo. Alternativa descartada: copiarlas en cada app.
2. **Calorías sin convertir.** A diferencia de las calorías por minuto (cal, que `kcal()` divide por 1000), las del entrenamiento ya vienen en kcal: se muestran tal cual.
3. **Tipos solo confirmados.** La tabla de nombres arranca con un único código (140). Gadgetbridge tiene una lista más larga, pero no está probada contra nuestra Band 10; se suma un código cuando se compare con su pantalla.
