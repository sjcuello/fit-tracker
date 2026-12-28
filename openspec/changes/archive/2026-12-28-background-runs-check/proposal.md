## Why

En el moto g84 (2026-12-28), Ajustes → «Última» no avanzó entre las 14:32 y las 15:32 aunque el segundo plano es «cada 15 min». Había que saber si Android restringía la app, si la tarea estaba mal agendada o si era otra cosa, antes de tocar código.

## What Changes

- Investigación, sin cambios de código. Hallazgos:
  - Android no restringe la app: grupo de espera 10 (activo), sin ahorro de batería, `RUN_ANY_IN_BACKGROUND` permitido; el trabajo de WorkManager tenía solo pendiente la demora de 15 min.
  - `expo-background-task` 58.0.15 (`BackgroundTaskScheduler.runTasks`) no ejecuta la tarea si la app está en primer plano: la vuelve a agendar en 15 min. A las 15:17 el log dice «App is in the foreground». La app estuvo abierta casi todo el tiempo por las pruebas por adb, y se reinstaló varias veces.
  - Con la app en el fondo, corrió a las 15:32:33 («Executing task 'band-background-sync'», «Task successfully finished» a los 17 s) y agendó la siguiente a 15 min.
- README, «Si algo falla»: el síntoma y cómo verlo en `logcat`.
- No hace falta arreglo: con la app abierta, la lectura al abrir o volver (`daily-use`) cubre el hueco.

## Capabilities

### New Capabilities

- `background-runs-check`: diagnóstico documentado de cuándo corre el segundo plano en Android.

### Modified Capabilities

- Ninguna.

## Impact

- `README.md` (una fila en «Si algo falla»).
