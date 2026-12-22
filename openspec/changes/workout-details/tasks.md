## 1. Implementación

- [x] 1.1 `workoutName` y `workoutDuration` en `packages/contracts/src/workouts.ts`, con test
- [x] 1.2 Web: tipo, duración con segundos y calorías en `WorkoutsView.tsx`
- [x] 1.3 App: lo mismo en Historial (`History.tsx`)
- [x] 1.4 Distancia en km (`workoutDistance`), confirmada con la caminata de las 14:50 (pantalla "0,11 km", `distanceRaw` 110)

## 2. Verificación

- [x] 2.1 `pnpm typecheck`, `pnpm lint`, tests de contracts y web
- [x] 2.2 El entrenamiento de pesas del 22/12 en la web (Playwright) y en el moto g84 dice "Levantamiento de pesas", "18 min 33 s" y "50 kcal"; la caminata de las 14:50, "0,11 km". Verificado el 22/12 en la web y en Historial del moto g84
