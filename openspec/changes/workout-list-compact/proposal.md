## Why

La pestaña Ejercicio (`app-workouts-tab`) muestra cada entrenamiento como una tarjeta completa con su curva de FC, de unos 350 dp de alto, y al entrar consulta la FC por minuto de todos los entrenamientos de la semana, uno por uno. Con 3 entrenamientos por día anda; si la pulsera registra muchos (por ejemplo, caminatas cortas con la detección automática, que en la Band 10 sigue `unknown`), el día se vuelve varias pantallas de scroll y la pestaña tarda en abrir. Sigue la Fase 4 del maestro (§11 Mobile, punto 4 "Entrenamiento"), cola de UX sobre datos ya disponibles.

## What Changes

- Resumen del día elegido arriba del detalle: minutos, kcal sumadas y cuántos entrenamientos hubo de cada tipo (por ejemplo "4 caminatas al aire libre · 1 levantamiento de pesas"). Si a algún entrenamiento le falta un valor, la suma lo dice; nunca cuenta el faltante como 0.
- Lista compacta: una fila por entrenamiento con tipo, hora de inicio, duración y kcal. Tocar la fila despliega el detalle de hoy (todos los valores y la curva "FC por minuto"); tocarla de nuevo lo cierra.
- La FC por minuto se lee de la base local al desplegar un entrenamiento, no al abrir la pestaña.
- El gráfico "FC por minuto" pasa de rayas sueltas a una línea con guías cada 10 lpm (con `react-native-svg`): las rayas no se entendían, el último minuto incompleto se veía como una barra gris y el eje solo tenía dos números.
- Sin cambios en la API, el contrato, el esquema SQLite ni la pulsera. Nada **BREAKING**.
- Fuera de alcance: marcar los entrenamientos detectados solos (depende de probar la detección automática en la Band 10) y la web.

## Capabilities

### New Capabilities

### Modified Capabilities
- `app-workouts-tab`: el detalle del día pasa a resumen más lista compacta que se despliega, y la FC por minuto se lee al desplegar.

## Impact

- `apps/mobile/Workouts.tsx`: resumen, filas desplegables, carga de la FC al desplegar y la línea de FC. `DayChart` de `DayScreen.tsx` vuelve a ser privado de Hoy.
- `apps/mobile/package.json`: dependencia nueva `react-native-svg` 15.16.0 (MIT, la versión que pide Expo SDK 58, con código nativo: hay que recompilar el build de desarrollo).
- `packages/storage/src/workouts.ts`: `workoutDays` suma también las kcal del día, con su marca de incompleto; prueba en `workouts.test.ts`.
- Reutiliza `workoutName`, `workoutDuration` y `workoutDistance` de `packages/contracts`, `readHeartRate` y el kit de `ui.tsx`. Sin migraciones.
- Hardware: no escribe a la pulsera. La verificación con datos reales es en el moto g84 por adb; sin teléfono queda `blocked/unverified`.
