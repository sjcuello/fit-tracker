## 0. Bloqueo

- [ ] 0.1 Santiago hace un entrenamiento y anota su pantalla de resumen; se compara con la lectura (`band-metrics-discovery` 1.4). El 21/12 Santiago decidió adelantar la parte de datos (1.x) sin esperar esto: calorías y distancia viajan como `*Raw`, sin convertir

## 1. Datos

- [x] 1.1 Registro `workout` en el contrato, con prueba (fin no anterior al inicio, FC 1–254, sin campos de más, sin repetir en el lote); `GET /v1/workouts` y `/:id`; exportación y borrado lo incluyen
- [x] 1.2 Tabla local (migración del teléfono 5), `saveWorkouts` con cursor `workouts`, outbox, pendientes y exportación local; `readAndStore` lee los entrenamientos (solo lectura) si la pulsera declara `0x17/0x07`. Instalada en el moto g84: abre sobre la base real. Lectura con la pulsera: `blocked/unverified` (desvinculada)
- [x] 1.3 Migración `0009_workouts.sql` (OK de Santiago, aplicada en local el 21/12 después de una copia) e ingesta con las reglas de revisión de las noches
- [x] 1.4 Endpoint de lectura con ownership e integración A vs B (`workouts.itest.ts`: el mismo 404 para uno ajeno o inexistente)

## 2. Pantallas

- [ ] 2.1 App: entrenamientos en Historial
- [ ] 2.2 Web: lista y detalle

## 3. Verificación

- [ ] 3.1 lint, typecheck, tests
- [ ] 3.2 El entrenamiento de 0.1 se ve igual en la pulsera, la app y la web
