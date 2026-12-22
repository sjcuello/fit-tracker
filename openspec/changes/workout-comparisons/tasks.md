## 1. Datos

- [x] 1.1 `compareWorkout(workout, all)` en `packages/storage/src/workouts.ts`; pruebas: primero, más largo, promedio, empate, sin duración, otro tipo.

## 2. Pantalla

- [x] 2.1 `Workouts.tsx` lee todos los entrenamientos guardados y muestra la comparación en el detalle.
- [x] 2.2 `pnpm lint`, `pnpm typecheck` y pruebas de storage en verde.

## 3. Verificación

- [x] 3.1 En el moto g84: pesas y caminata de 14:28 "Primer entrenamiento de este tipo", caminata de 14:50 "El más largo de este tipo hasta ahora (2 en total)".

## 4. Cierre

- [x] 4.1 `docs/PROGRESS.md` y mensaje de commit.

## Notas (22/12)

- 73 pruebas de storage en verde (nueva: `compareWorkout` con primero, más largo, promedio, empate, sin duración, otro tipo y sin tipo); `pnpm typecheck` y `pnpm lint` en verde.
- En el moto g84: pesas y caminata de 14:28 "Primer entrenamiento de este tipo"; caminata de 14:50 "El más largo de este tipo hasta ahora (2 en total)". El caso "contra el promedio" no tiene datos reales todavía: queda cubierto solo por la prueba.
