## Context

`Workouts.tsx` carga los entrenamientos de 7 días con `readWorkouts`, los agrupa con `workoutDays` y, en el mismo `load()`, llama a `readHeartRate` una vez por entrenamiento antes de mostrar nada. El día elegido se dibuja como una `WorkoutCard` completa por entrenamiento, con 5 filas y `HeartCurve`.

## Goals / Non-Goals

**Goals:**
- Que un día con 10 o más entrenamientos se lea en una pantalla.
- Que abrir la pestaña no dependa de cuántos entrenamientos hay.
- Un resumen del día con lo que ya dio la pulsera.

**Non-Goals:**
- Juntar entrenamientos cortos en uno: la pantalla muestra lo que la pulsera registró.
- Marcar los detectados solos ni probar la detección automática.
- Cambiar el gráfico de 7 días.

## Decisions

- **Kcal del día en `workoutDays`**: `WorkoutDay` suma `calories` (de `calories_raw`, ya en kcal) y `caloriesIncomplete`, igual que `seconds`/`incomplete`. Sumar los totales de entrenamientos distintos es correcto: cada uno es su propio total, no un acumulado. La función ya tiene pruebas; una pantalla no.
- **Tipos del día en la pantalla**: se cuentan por `workoutName` con un `reduce` corto; el plural es "N × nombre" para no inventar plurales en español de ~110 nombres ("3 × Caminata al aire libre · 1 × Levantamiento de pesas"). Alternativa descartada: plurales a mano en la tabla de contracts, mucho texto por poco.
- **Fila desplegable**: `Pressable` con `accessibilityRole="button"` y `accessibilityState={{ expanded }}`. Se puede tener más de una abierta. Si el día tiene un solo entrenamiento, arranca abierto. Cambiar de día cierra todo.
- **FC al desplegar**: cada fila guarda su FC en su propio estado; la primera vez que se abre se llama a `readHeartRate(…, start_at, end_at, 60_000)` y se guarda. Mientras carga, la fila dice "Cargando FC por minuto…". La base ya está abierta por `openLocalDatabase` (cachea la conexión), así que no hay costo de reabrirla.
- **Fila compacta**: `Tipo` en la primera línea; `14:50 · 56 min · 120 kcal` en la segunda, con "Sin datos" en lugar de la duración o las kcal que falten. La duración en la fila es en minutos; con segundos va en el detalle.
- **Línea de FC con `react-native-svg`** (Santiago eligió esta opción): una línea por minuto, cortada donde falta un minuto (nunca se une a través del hueco ni se rellena), un punto si un minuto queda solo, y guías cada 10 lpm con su número. Cada minuto se dibuja en el medio de su mínima y su máxima; si difieren, además se ve una raya vertical con el rango. Solo se dibujan los minutos enteros: el último empieza unos segundos antes del fin y nunca tiene dato. Alternativas descartadas: puntos con guías sin dependencias (poco más claro que lo de antes) y texto sin gráfico (pierde la forma). Sin librería de gráficos encima: `Polyline`, `Line`, `Circle` y `Text` alcanzan.

## Risks / Trade-offs

- [Más toques para ver la FC de un entrenamiento] → con un solo entrenamiento arranca abierto, que es el caso de hoy.
- [Dependencia nativa nueva] → la mantiene Software Mansion y es la que fija Expo SDK 58; el cambio de SDK la actualiza con `expo install`.
- [El resumen de tipos se alarga con muchos tipos distintos] → poco probable en un día; si pasa, la línea se corta en varias, no se esconde nada.
