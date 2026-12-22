## 0. Bloqueo

- [x] 0.1 Santiago hace un entrenamiento y anota su pantalla de resumen; se compara con la lectura (`band-metrics-discovery` 1.4). El 21/12 Santiago decidió adelantar la parte de datos (1.x) sin esperar esto: calorías y distancia viajan como `*Raw`, sin convertir. **Hecho el 22/12:** levantamiento de pesas de 18:33, 50 kcal, FC 61–84 (promedio 71); la lectura coincide y las calorías son kcal

## 1. Datos

- [x] 1.1 Registro `workout` en el contrato, con prueba (fin no anterior al inicio, FC 1–254, sin campos de más, sin repetir en el lote); `GET /v1/workouts` y `/:id`; exportación y borrado lo incluyen
- [x] 1.2 Tabla local (migración del teléfono 5), `saveWorkouts` con cursor `workouts`, outbox, pendientes y exportación local; `readAndStore` lee los entrenamientos (solo lectura) si la pulsera declara `0x17/0x07`. Instalada en el moto g84: abre sobre la base real. Lectura con la pulsera: `blocked/unverified` (desvinculada)
- [x] 1.3 Migración `0009_workouts.sql` (OK de Santiago, aplicada en local el 21/12 después de una copia) e ingesta con las reglas de revisión de las noches
- [x] 1.4 Endpoint de lectura con ownership e integración A vs B (`workouts.itest.ts`: el mismo 404 para uno ajeno o inexistente)

## 2. Pantallas

- [x] 2.1 App: tarjeta "Entrenamientos" en Historial (fecha y horario, duración, pasos, FC mínima–máxima; "sin dato" por campo). Moto g84: se ve "No hay entrenamientos en este período." Con un entrenamiento real: `blocked/unverified` (pulsera desvinculada)
- [x] 2.2 Web: sección "Entrenamientos" en Día, con una tabla por entrenamiento. El simulador ahora genera la corrida de cada tercer día como entrenamiento (sin calorías ni distancia). Playwright, Alice, Simulator 1: 18/12 "18:17 a 19:01, 44 min, 7.016 pasos, 138 – 150 lpm"; 19/12, mensaje sin entrenamientos. La fila ya trae todo lo que se mide, así que no hay pantalla de detalle aparte (el endpoint `/:id` queda para cuando haga falta)

## 3. Verificación

- [x] 3.1 lint, typecheck, tests (simulador 8, storage 66) y 80 pruebas de integración
- [x] 3.2 El entrenamiento de 0.1 se ve igual en la pulsera, la app y la web. 22/12: app (Historial) y web (Día) dicen "13:42 a 14:00 · 19 min · 0 pasos · FC 61–84"; la pulsera dice 18:33, porque la app y la web redondean a minutos
