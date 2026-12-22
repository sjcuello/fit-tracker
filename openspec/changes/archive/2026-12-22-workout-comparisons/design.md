## Context

`Workouts.tsx` ya lee los entrenamientos de las últimas 12 semanas con `readWorkouts`; para comparar hace falta toda la historia del teléfono (pocos cientos de filas como mucho).

## Goals / Non-Goals

**Goals:** una comparación honesta por duración con los anteriores del mismo tipo.

**Non-Goals:** comparar kcal, distancia o FC (se puede sumar después con la misma forma); récords con medallas (el maestro deja la gamificación afuera).

## Decisions

- **Contra los anteriores, no contra todos**: "el más largo" dice lo que era al momento de hacerlo, y no cambia el texto de un entrenamiento viejo cuando aparece uno nuevo.
- **Mismo tipo = mismo `activity_code`**; un entrenamiento sin código no se compara.
- **Promedio simple de las duraciones** de los anteriores: cada entrenamiento pesa igual, que es lo que se quiere comparar (no es una media de medias).
- **Más largo** solo si supera a todos los anteriores (un empate cae en el promedio).
- **Dónde**: `compareWorkout(workout, all)` en `packages/storage/src/workouts.ts`, junto a `workoutDays`; no es una fórmula de salud, así que no va a `packages/algorithms`.

## Risks / Trade-offs

- [Pocos anteriores hacen el promedio ruidoso] → se dice con cuántos se compara.
