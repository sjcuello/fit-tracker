## 1. Algoritmo

- [x] 1.1 `training-load.ts`: `edwardsTrimp(zoneMinutes)`, `loadTrend(week, previous4)` y `TRAINING_LOAD_VERSION`; pruebas con los escenarios (35; 1,4 más alta; 0,8 parecida con semana vacía; promedio 0).

## 2. Pantalla

- [x] 2.1 `Workouts.tsx`: carga de la semana elegida, comparación o "desde la semana del …", aviso de carga incompleta; nada sin FC máxima o sin entrenamientos.
- [x] 2.2 `pnpm lint`, `pnpm typecheck` y pruebas de algorithms en verde.

## 3. Verificación

- [x] 3.1 En el moto g84 con año de nacimiento: la semana del 21/12 muestra su carga y desde cuándo se compara. La comparación con datos reales: `blocked/unverified` hasta tener 4 semanas de entrenamientos (no antes del 18/01).

## 4. Cierre

- [x] 4.1 `docs/PROGRESS.md` y mensaje de commit.

## Notas (22/12)

- 8 pruebas de algorithms en verde (2 de carga); `pnpm typecheck` y `pnpm lint` en verde. La regla de historia se probó con node: con el primer entrenamiento el 22/12, la semana del 11/01 no compara y la del 18/01 sí.
- En el moto g84, sin año de nacimiento no se ve carga (correcto). 3.1 `blocked/unverified`: la carga con datos reales espera el año de nacimiento, y la comparación, 4 semanas de entrenamientos (desde la semana del 18/01).
- Con el año de nacimiento cargado: semana del 21/12 "Carga de la semana: 2" (los 2 minutos en zona 1) y "Se va a poder comparar … desde la semana del 18/1". La comparación sigue `blocked/unverified` hasta esa semana.
