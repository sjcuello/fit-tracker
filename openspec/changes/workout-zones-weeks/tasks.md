## 1. Algoritmo (packages/algorithms, nuevo)

- [ ] 1.1 Crear `packages/algorithms` (TypeScript strict, `node:test`, sin dependencias de RN/SQLite), registrado en el workspace, typecheck y lint; si `recovery-index` ya lo creó, reutilizarlo.
- [ ] 1.2 `heart-zones.ts`: `tanakaMaxHeartRate`, `observedMaxHeartRate` (2 minutos seguidos), `zoneOf`, `zoneMinutes`, `HEART_ZONES_VERSION`; pruebas con los escenarios de `workout-hr-zones` (1995 → 186, pico suelto, límites 94–171 con máxima 190, minutos sin FC).

## 2. Datos (packages/storage)

- [ ] 2.1 Lectura de los minutos con FC dentro de los entrenamientos guardados (para la máxima observada), con prueba sobre SQLite en memoria.
- [ ] 2.2 Agrupar por semana lunes–domingo reutilizando `workoutDays` con inicios de semana; prueba del cruce domingo → lunes.

## 3. Pantalla (apps/mobile)

- [ ] 3.1 `Profile.tsx` guarda `birthYear` en el teléfono (`writeSetting`) al leer y al guardar el Perfil.
- [ ] 3.2 Semanas: 12 barras tocables y tira de 7 días con círculos por minutos; elección por defecto y al tocar; etiquetas accesibles.
- [ ] 3.3 Zonas en el detalle: línea pintada por zona, barra de minutos por zona con números, FC máxima con su fuente, aviso sin año de nacimiento.
- [ ] 3.4 `pnpm lint`, `pnpm typecheck` y las pruebas de algorithms y storage en verde, con su salida.

## 4. Verificación en el teléfono (moto g84)

- [ ] 4.1 Instalar y revisar: 12 semanas con la actual a la derecha, la tira de esta semana con el círculo del 22/12, las zonas de las pesas y de las caminatas del 22/12 y la FC máxima con su fuente. Lo que no haya en los datos (semana pasada con entrenamientos, sin año de nacimiento): `blocked/unverified` o probado en el emulador, dicho así.

## 5. Cierre

- [ ] 5.1 `docs/PROGRESS.md`, `docs/DEVICE_CAPABILITIES.md` si cambia algo de la pulsera (no se espera) y mensaje de commit.
