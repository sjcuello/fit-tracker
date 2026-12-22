## 1. Datos (packages/storage)

- [x] 1.1 `readWorkouts(db, deviceId, source, from, to)` con la consulta que hoy está en `History.tsx` (inicio en `[from, to)`, orden por inicio); verificar con una prueba en `node:test` sobre SQLite en memoria que filtra por pulsera, fuente y rango, y que los `NULL` siguen `NULL`.
- [x] 1.2 `workoutDays(workouts, dayStarts)` pura: por día, entrenamientos, minutos sumados y `incomplete` si falta alguna duración; verificar con prueba: día vacío sin minutos (no 0 como dato), duración `NULL` → incompleto, entrenamiento que cruza medianoche cuenta en el día de inicio.
- [x] 1.3 `pnpm --filter @fit-tracker/storage test` en verde, con su salida.

## 2. Pantalla (apps/mobile)

- [x] 2.1 `DayChart` recibe sus marcas de eje (Hoy sigue pasando "00…24"); verificar que Hoy se ve igual en el emulador.
- [x] 2.2 Pantalla "Entrenamientos": gráfico de 7 columnas tocables (elegida en `colors.action`, "!" si incompleto, etiqueta accesible por columna) y día elegido, hoy por defecto; verificar en el emulador el estado sin entrenamientos.
- [x] 2.3 Detalle por entrenamiento con `workoutName`, `workoutDuration`, kcal, pasos, `workoutDistance`, FC mín–máx y "Sin datos" por cada `NULL`; "No hay entrenamientos este día." para un día vacío.
- [x] 2.4 Curva "FC por minuto" con `readHeartRate(…, start_at, end_at, 60_000)`, minutos sin FC en gris, o "FC por minuto: Sin datos"; etiqueta accesible con mínima, máxima y minutos con datos.
- [x] 2.5 `Root.tsx`: pestaña "Ejercicio" entre Historial y Ajustes, `BACK.workouts = 'today'`; verificar en el emulador que las 4 pestañas entran a 360 dp y atrás vuelve a Hoy.
- [x] 2.6 Historial: la lista pasa a tarjeta "N entrenamientos, X min" (o "No hay entrenamientos en este período") que abre la pestaña; `History.tsx` usa `readWorkouts` y deja de tener `WorkoutRow`/`workoutText`.
- [x] 2.7 `pnpm lint` y `pnpm --filter @fit-tracker/mobile typecheck` en verde, con su salida.

## 3. Verificación en el teléfono (hardware: moto g84 con la base real)

- [x] 3.1 Instalar en el moto g84 (`pnpm --filter @fit-tracker/mobile install:phone`) y abrir la pestaña: la caminata (tipo 2, 14:50, 0,11 km) y las pesas (tipo 140, 18:33, 50 kcal) del 22/12 coinciden con su pantalla de resumen; TalkBack lee las columnas y la curva. Sin teléfono: `blocked/unverified`, nunca `done`.
- [x] 3.2 Registrar en `docs/DEVICE_CAPABILITIES.md` (fila Workouts) si hubo FC por minuto durante esos entrenamientos y cuántos minutos.

## 4. Cierre

- [x] 4.1 Actualizar `docs/PROGRESS.md` (Fase 4: pestaña de entrenamientos, qué se vio en el teléfono y qué quedó sin ver) y dar el mensaje de commit.

## Notas de cierre (22/12)

- `readWorkouts` y `workoutDays` viven en `packages/storage/src/workouts.ts`; el tipo se llama `StoredWorkout` (ya existía un `WorkoutRow` en `outbox.ts`). 69 pruebas de storage en verde; `pnpm typecheck` y `pnpm lint` en verde.
- Verificado en el moto g84 (no en el emulador): 4 pestañas entran; el 22/12 muestra 88 min y 3 entrenamientos (pesas 18 min 33 s, 50 kcal, 0,00 km, FC 61–84; caminatas 0,16 y 0,11 km); el 21/12 dice "sin entrenamientos" y "No hay entrenamientos este día."; Historial muestra "3 entrenamientos, 88 min" y abre Ejercicio; atrás vuelve a Hoy. Hoy se ve igual con `DayChart` y sus horas por defecto.
- Etiquetas accesibles leídas del árbol de accesibilidad ("lunes 21: sin entrenamientos", "martes 22: 88 min, 3 entrenamientos"); TalkBack con voz no se probó.
- FC por minuto durante los entrenamientos: 18 de 19 minutos (pesas), 13 de 14 y 57 de 57 (caminatas). La curva de las pesas va de 65 a 78 lpm y el mín–máx del entrenamiento dice 61–84: vienen de registros distintos y se muestran con rótulos separados.

