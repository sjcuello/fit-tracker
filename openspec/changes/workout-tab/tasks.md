## 1. Datos (packages/storage)

- [ ] 1.1 `readWorkouts(db, deviceId, source, from, to)` con la consulta que hoy está en `History.tsx` (inicio en `[from, to)`, orden por inicio); verificar con una prueba en `node:test` sobre SQLite en memoria que filtra por pulsera, fuente y rango, y que los `NULL` siguen `NULL`.
- [ ] 1.2 `workoutDays(workouts, dayStarts)` pura: por día, entrenamientos, minutos sumados y `incomplete` si falta alguna duración; verificar con prueba: día vacío sin minutos (no 0 como dato), duración `NULL` → incompleto, entrenamiento que cruza medianoche cuenta en el día de inicio.
- [ ] 1.3 `pnpm --filter @fit-tracker/storage test` en verde, con su salida.

## 2. Pantalla (apps/mobile)

- [ ] 2.1 `DayChart` recibe sus marcas de eje (Hoy sigue pasando "00…24"); verificar que Hoy se ve igual en el emulador.
- [ ] 2.2 Pantalla "Entrenamientos": gráfico de 7 columnas tocables (elegida en `colors.action`, "!" si incompleto, etiqueta accesible por columna) y día elegido, hoy por defecto; verificar en el emulador el estado sin entrenamientos.
- [ ] 2.3 Detalle por entrenamiento con `workoutName`, `workoutDuration`, kcal, pasos, `workoutDistance`, FC mín–máx y "Sin datos" por cada `NULL`; "No hay entrenamientos este día." para un día vacío.
- [ ] 2.4 Curva "FC por minuto" con `readHeartRate(…, start_at, end_at, 60_000)`, minutos sin FC en gris, o "FC por minuto: Sin datos"; etiqueta accesible con mínima, máxima y minutos con datos.
- [ ] 2.5 `Root.tsx`: pestaña "Ejercicio" entre Historial y Ajustes, `BACK.workouts = 'today'`; verificar en el emulador que las 4 pestañas entran a 360 dp y atrás vuelve a Hoy.
- [ ] 2.6 Historial: la lista pasa a tarjeta "N entrenamientos, X min" (o "No hay entrenamientos en este período") que abre la pestaña; `History.tsx` usa `readWorkouts` y deja de tener `WorkoutRow`/`workoutText`.
- [ ] 2.7 `pnpm lint` y `pnpm --filter @fit-tracker/mobile typecheck` en verde, con su salida.

## 3. Verificación en el teléfono (hardware: moto g84 con la base real)

- [ ] 3.1 Instalar en el moto g84 (`pnpm --filter @fit-tracker/mobile install:phone`) y abrir la pestaña: la caminata (tipo 2, 14:50, 0,11 km) y las pesas (tipo 140, 18:33, 50 kcal) del 22/12 coinciden con su pantalla de resumen; TalkBack lee las columnas y la curva. Sin teléfono: `blocked/unverified`, nunca `done`.
- [ ] 3.2 Registrar en `docs/DEVICE_CAPABILITIES.md` (fila Workouts) si hubo FC por minuto durante esos entrenamientos y cuántos minutos.

## 4. Cierre

- [ ] 4.1 Actualizar `docs/PROGRESS.md` (Fase 4: pestaña de entrenamientos, qué se vio en el teléfono y qué quedó sin ver) y dar el mensaje de commit.
