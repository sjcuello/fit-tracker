## 1. Investigación

- [x] 1.1 Restricciones de Android para la app (grupo de espera, ahorro de batería, appops, deviceidle) y estado del trabajo en `dumpsys jobscheduler`
- [x] 1.2 Leer `BackgroundTaskScheduler.kt` de `expo-background-task` 58.0.15: con la app en primer plano, la corrida se pospone 15 min
- [x] 1.3 En el moto g84: 15:17 «App is in the foreground»; con la app en el fondo, corrida real a las 15:32:33 («Task successfully finished»)
- [x] 1.4 Fila en «Si algo falla» del README

## 2. Verificación

- [x] 2.1 `openspec validate background-runs-check`
