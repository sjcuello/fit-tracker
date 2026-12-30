## 1. Registro persistente (decisión 1)

- [x] 1.1 Migración local nueva con la tabla `diagnostic_log`. Verificar: un test de `packages/storage` que migra una base vacía y una con datos
- [x] 1.2 `log.ts`:
  - guarda cada línea sin esperar;
  - carga los últimos 50 grupos al abrir;
  - recorta a 3 días y 5000 líneas al abrir y cada 200 líneas;
  - muestra la fecha si la línea no es de hoy;
  - `clearLog` borra la tabla.
  
  Cerrar sesión (`Settings.tsx`) y entrar (`Login.tsx`) llaman a `clearLog`. Verificar: typecheck y lint
- [x] 1.3 Actualizar el comentario de cabecera de `log.ts` ("In memory only") con lo nuevo: qué se guarda, dónde y por cuánto

## 2. Entrenamientos con test (decisión 2)

- [x] 2.1 `readWorkoutTotals(ask, numbers)` y `workoutsToNotify(workouts, lastNotifiedEnd, now)` en `packages/storage/src/workouts.ts`. Verificar con tests:
  - un número rechazado con 123001 va a `skipped` y los demás se leen;
  - un tiempo vencido corta;
  - un entrenamiento ya avisado, uno de hace más de 15 min y uno nuevo dan solo el nuevo;
  - dos nuevos salen del más viejo al más nuevo
- [x] 2.2 `band.ts` (`readWorkouts`, `notifyFinishedWorkouts`) las usa y borra su lógica. Verificar: typecheck y lint

## 3. `band.ts` en tres módulos (decisión 3)

- [x] 3.1 Mover a `bandLink.ts` todo lo que toca la conexión, y a `bandLab.ts` los experimentos, sin cambiar el código movido; actualizar los imports (`PairScreen`, `App`, `BandCard`, `DayScreen`, `background`, `Root`, `Settings`, `Goals`). Verificar: `band.ts` no importa `bandLink.ts` ni `bandLab.ts`, typecheck y lint pasan, y Metro no avisa ciclos al cargar el bundle. Hecho: el código movido es idéntico línea por línea y el grafo de imports de `apps/mobile` no tiene ciclos; en el moto g84 (30/12 17:40) la app arranca sin avisos de ciclos ni errores

## 4. Ajustes en un solo lugar (decisión 4)

- [x] 4.1 `packages/storage/src/settings.ts` con `readSetting(db, key)` y `writeSetting(db, key, value)` (JSON; `null` borra), exportados desde `index.ts`. `health-export.ts` usa estos y borra su copia. Verificar: un test de ida y vuelta (objeto, número, texto, `null` borra) y `pnpm --filter @fit-tracker/storage test` pasa
- [x] 4.2 Migración local nueva en `MIGRATIONS`: `UPDATE local_settings SET value = json_quote(value) WHERE key IN ('ui.theme', 'ui.theme.unsent')`. Verificar: un test que migra una base con `ui.theme = light` y lee `"light"` con `readSetting`
- [x] 4.3 `apps/mobile/localDatabase.ts` exporta `readSetting`/`writeSetting` atados a `fit-tracker.db`; se borran los de `weather.ts` y se cambian sus imports (`band.ts`, `bandLink.ts`, `bandLab.ts` si los usa, `healthExport.ts`, `background.ts`, `exportFolder.ts`, `weatherAlerts.ts`, `Root.tsx`, `Profile.tsx`). `theme.ts` y `syncDay.ts` (con la base de su tipo de día) usan el par de `packages/storage`. Verificar: `rg -n "local_settings" apps/mobile` no encuentra nada y `pnpm --filter @fit-tracker/mobile typecheck` pasa

## 5. Días y semanas locales (decisión 5)

- [x] 5.1 `packages/storage/src/local-days.ts` con `dayStart`, `addDays`, `weekStart` (lunes) y `localDate`. Verificar con test (`process.env.TZ` fijo): el lunes de un domingo es el lunes anterior; `addDays` sobre el cambio de horario de `America/Sao_Paulo` (4/11/2018) cae a medianoche local; `localDate` de las 23:59 es ese día
- [x] 5.2 `period-export.ts`, `DayPicker.tsx`, `Workouts.tsx`, `History.tsx` y `ExportScreen.tsx` usan `local-days.ts` y borran sus copias. Verificar: `period-export.test.ts` pasa sin cambios y la app compila. `DayScreen.tsx` tenía otra copia y también usa `addDays`

## 6. Nombres y web (decisiones 6 y 7)

- [x] 6.1 `mv apps/mobile/App.tsx apps/mobile/Diagnostic.tsx` (no `git mv`) y cambiar el import de `Root.tsx`. Verificar: typecheck
- [x] 6.2 `apps/web/src/hooks.ts` con `useRoute` y `useTheme`; el panel los usa. Verificar: `pnpm --filter @fit-tracker/web test` y recorrer con el MCP de Playwright el cambio de sección, de tema y de día

## 7. Verificación y cierre

- [ ] 7.1 **Física (moto g84), `blocked/unverified` hasta hacerla.**
  - El registro tiene líneas, forzar el cierre (`am force-stop`) y abrir: siguen ahí, en orden, con fecha si no son de hoy.
  - "Limpiar" y forzar el cierre: el registro vuelve vacío.
  - "Actualizar" lee igual que antes.
  - La conexión permanente conecta y el clima sale.
  - Un objetivo cambiado llega a la pulsera.
  - Un entrenamiento corto avisa una sola vez.
  - El tema guardado antes de instalar se mantiene.

  Resultado del 30/12, 17:40–17:43, moto g84:
  - Hecho: el registro sobrevive al cierre forzado, en orden y con la ejecución nueva en su propio grupo.
  - Hecho: "Limpiar" más cierre forzado deja solo las líneas nuevas.
  - Hecho: "Actualizar" lee por la conexión permanente y envía el lote.
  - Hecho: la conexión permanente conecta.
  - Hecho: el tema "Claro" se mantiene.
  - Hecho: los objetivos guardados se leen.
  - Pendiente: la fecha en líneas de otro día (se ve mañana).
  - Hecho (17:49): "Clima enviado" en una lectura.
  - Hecho (17:46, con OK de Santiago): Ejercicio pasó a 55 min y el registro dice "Objetivos de la pulsera: exercise 55". Santiago confirmó que la pulsera muestra 55 min.
  - Hecho (17:48): "Otro terminado · 2 min 38 s · 9 kcal · FC 68–85" llegó una vez; la lectura de "Actualizar" a las 17:49 no lo repitió.
- [x] 7.2 `pnpm lint`, `pnpm typecheck` y `pnpm test` con la salida real; `/ponytail-review` del change; `docs/PROGRESS.md` actualizado; mensaje de commit listo, sin commitear
