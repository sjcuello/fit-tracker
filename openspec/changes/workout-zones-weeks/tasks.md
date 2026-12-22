## 1. Algoritmo (packages/algorithms, nuevo)

- [x] 1.1 Crear `packages/algorithms` (TypeScript strict, `node:test`, sin dependencias de RN/SQLite), registrado en el workspace, typecheck y lint; si `recovery-index` ya lo creó, reutilizarlo.
- [x] 1.2 `heart-zones.ts`: `tanakaMaxHeartRate`, `observedMaxHeartRate` (2 minutos seguidos), `zoneOf`, `zoneMinutes`, `HEART_ZONES_VERSION`; pruebas con los escenarios de `workout-hr-zones` (1995 → 186, pico suelto, límites 94–171 con máxima 190, minutos sin FC).

## 2. Datos (packages/storage)

- [x] 2.1 Lectura de los minutos con FC dentro de los entrenamientos guardados (para la máxima observada), con prueba sobre SQLite en memoria.
- [x] 2.2 Agrupar por semana lunes–domingo reutilizando `workoutDays` con inicios de semana; prueba del cruce domingo → lunes.

## 3. Pantalla (apps/mobile)

- [x] 3.1 `Profile.tsx` guarda `birthYear` en el teléfono (`writeSetting`) al leer y al guardar el Perfil.
- [x] 3.2 Semanas: 12 barras tocables y tira de 7 días con círculos por minutos; elección por defecto y al tocar; etiquetas accesibles.
- [x] 3.3 Zonas en el detalle: línea pintada por zona, barra de minutos por zona con números, FC máxima con su fuente, aviso sin año de nacimiento.
- [x] 3.4 `pnpm lint`, `pnpm typecheck` y las pruebas de algorithms y storage en verde, con su salida.

## 4. Verificación en el teléfono (moto g84)

- [x] 4.1 Instalar y revisar: 12 semanas con la actual a la derecha, la tira de esta semana con el círculo del 22/12, las zonas de las pesas y de las caminatas del 22/12 y la FC máxima con su fuente. Lo que no haya en los datos (semana pasada con entrenamientos, sin año de nacimiento): `blocked/unverified` o probado en el emulador, dicho así.

## 5. Cierre

- [x] 5.1 `docs/PROGRESS.md`, `docs/DEVICE_CAPABILITIES.md` si cambia algo de la pulsera (no se espera) y mensaje de commit.

## Notas (22/12)

- `packages/algorithms` creado (`recovery-index` todavía no lo había creado): 4 pruebas. Storage: 72 pruebas (nuevas: `readWorkoutMinutes`, semana domingo → lunes). `pnpm typecheck` y `pnpm lint` en verde.
- En el moto g84: 12 semanas con la actual a la derecha ("semana del 21/12 al 27/12: 88 min, 3 entrenamientos"), tira con el lunes 21 en gris, el martes 22 grande y los días que no pasaron sin punto. Sin año de nacimiento en el teléfono, el detalle de las pesas dice cómo cargarlo y la línea sale sin zonas.
- Pendiente de 4.1: el Perfil de la cuenta de Santiago no tiene año de nacimiento; las zonas con datos reales se ven cuando lo cargue (no lo cargo yo: es un dato suyo).
- Con el año de nacimiento cargado (22/12, 17:18): FC máxima 186, estimada por edad (ninguna FC observada la supera). Caminata de 14:28: 2 min en zona 1 (93–111 lpm) y 11 debajo de zona 1; caminata de 14:50: 56 min debajo de zona 1. Se corrigió en el momento que la línea casi no se veía en entrenamientos suaves (tono de zona 1 muy claro): debajo de zona 1 va en gris, y las zonas, del 45 al 100 % del rojo. Semana con un entrenamiento por encima de zona 1 para ver más colores: sin datos todavía.
