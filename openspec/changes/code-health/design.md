## Context

Ver `proposal.md` para el motivo. Estado actual que condiciona el diseño:

- `apps/mobile/log.ts` guarda grupos y líneas en variables del módulo (hasta 50 grupos de 200 líneas), con la hora sin fecha (`toLocaleTimeString()`). `log()` es sincrónico y lo llaman 17 archivos.
- La base local se abre una sola vez por nombre (`openLocalDatabase`) y serializa todas las llamadas en una cola; las migraciones locales viven en `packages/storage/src/database.ts` (`MIGRATIONS`, por `user_version`), y una migración publicada no se edita.
- Ajustes en `local_settings` (clave → texto):
  - `weather.ts` exporta `readSetting`/`writeSetting` en JSON, y los usan `band.ts`, `healthExport.ts`, `background.ts`, `exportFolder.ts`, `weatherAlerts.ts`, `Root.tsx` y `Profile.tsx`;
  - `theme.ts` guarda `ui.theme` y `ui.theme.unsent` como texto suelto (`light`, `1`) y borra con `null`;
  - `syncDay.ts` guarda `sync.lastSentAt` como número en texto, en la base de cada tipo de día;
  - `packages/storage/src/health-export.ts` tiene su copia privada en JSON;
  - `repositories.ts` guarda `sync.owner` como texto suelto, con `ON CONFLICT DO NOTHING`: es un candado de dueño, no un ajuste.
- `band.ts` (940 líneas): permisos; candado de conexión (`inUse`, `connectAndRun`, `withBand`); sesión y lectura (`openSession`, `readAndStore`, `readWorkouts`, `notifyFinishedWorkouts`, `readStress`); ajustes de la pulsera (batería, mediciones automáticas, objetivos); configuración (`configureSteps`); conexión permanente (`holding`, `held`, `startHolding` con música, clima y eventos de ejercicio, `readHeld`, `readWithBand`, `readPairedBand`); escrituras por la conexión permanente (`setGoal`); y experimentos (`rriTest`, `accelerometerTest`, `dvLiteControl`, `disableStress`).
- Días locales: `DayPicker.tsx` (`dayStart`, `addDays`, `mondayOf`), `Workouts.tsx` (lunes y semanas), `History.tsx` (`midnight`, `sinceMonday`), `ExportScreen.tsx` (`nextDay`) y `packages/storage/src/period-export.ts` (`localDate`, `nextDay`). Todos en la zona del teléfono, a propósito; la web usa una zona explícita y queda fuera.

## Goals / Non-Goals

**Goals:**
- Que el registro sobreviva a un cierre de la app y deje evidencia de las pruebas físicas largas.
- Que las reglas repetidas (ajustes, días y semanas, entrenamientos a avisar) vivan en un solo lugar con test, en `packages/storage`, donde ya corren los tests.
- Que quede claro qué código escribe en la pulsera y quién es el dueño de la conexión.

**Non-Goals:**
- Cambiar qué se lee, cuándo se lee o qué se escribe en la pulsera.
- Tests para `apps/mobile`: lo que se quiere probar pasa a `packages/storage`; la app queda como pegamento.
- Unificar los días de la web con los del teléfono (zona explícita contra zona del teléfono, por diseño).
- `sync.owner`: sigue con su propio acceso, por ser un candado y no un ajuste.

## Decisions

### 1. Registro en una tabla local, con escritura en segundo plano

Una migración local nueva crea `diagnostic_log` (`id` autoincremental, `group_id`, `group_title`, `group_at`, `at` en ms, `text`, `error`, `detail` en JSON). `log()` sigue sincrónico: actualiza la memoria como hoy y encola el INSERT sin esperarlo, por la cola ya existente de la base. Si el INSERT falla, se descarta en silencio (`console.warn` en desarrollo): registrar nunca puede romper una lectura, y anotar el error en el mismo registro haría un bucle.

- Al abrir la app, `log.ts` carga los últimos 50 grupos de la tabla y sigue los ids desde el mayor guardado.
- Al abrir y cada 200 líneas se borra lo de más de 3 días y lo que exceda 5000 líneas.
- "Limpiar", cerrar sesión y entrar con una cuenta borran la tabla. Entrar cubre la sesión que venció sin pasar por "Cerrar sesión" (hallazgo del review del 30/12).
- La hora se muestra con fecha cuando no es de hoy.
- Va en la base de la pulsera (`fit-tracker.db`), que es la que está cifrada con la clave del teléfono; la exportación local elige sus tablas una por una y no la incluye.

Alternativas descartadas:
- **Un JSON en `local_settings`**: reescribir todo el registro en cada línea, con varias líneas por minuto de la conexión permanente.
- **Un archivo de texto**: quedaría fuera de la base cifrada.
- **Esperar cada INSERT**: `log()` pasaría a ser asincrónico en 17 archivos.

### 2. Entrenamientos: lectura de totales y filtro de avisos en `packages/storage`

`packages/storage/src/workouts.ts` suma dos funciones:
- `readWorkoutTotals(ask, numbers)` → `{ workouts, skipped }`. Pide los totales de cada número; un rechazo de la pulsera (`HuaweiCodecError` con `COMMAND_REJECTED`) va a `skipped` con su motivo, y cualquier otro error corta.
- `workoutsToNotify(workouts, lastNotifiedEnd, now)`. Devuelve los terminados en los últimos 15 min y después de la última hora avisada, del más viejo al más nuevo.

La app hace el pedido por Bluetooth, la notificación y el guardado de `workouts.notified`. Así los dos arreglos del 30/12 (`band-live-workout` 2.4 y 2.5) quedan con test sin necesitar un runner en `apps/mobile`.

### 3. `band.ts` partido en tres módulos sin imports circulares

- **`band.ts`**: sesión y lectura, sin estado de conexión. Permisos, `openSession`, `readAndStore`, `readOnLink`, `setupNow`, `configureSteps`, `calibrateStress`, `pairedBand`, `bandDetails` y los ajustes guardados de la pulsera (batería, mediciones automáticas, objetivos). No importa los otros dos.
- **`bandLink.ts`**: el único dueño de la conexión (maestro §3.1). `inUse`, `connectAndRun`, `withBand`, la conexión permanente (`startHolding` con música, clima y eventos de ejercicio, `readHeld`, `readWithBand`, `startPermanentLink`, `stopHolding`, `setPermanentLink`, `isHolding`, `isLinked`), `readPairedBand`, `bindBand`, `unpairBand` y `setGoal` (escribe por la conexión permanente). Importa `band.ts`.
- **`bandLab.ts`**: los experimentos de Diagnóstico que escriben en la pulsera (`rriTest`, `accelerometerTest`, `dvLiteControl`, `disableStress` y sus ayudas). Importa `band.ts`.
- Lo que usan dos módulos queda en `band.ts` y se exporta sin cambios: `answerBandRequests`, `readOnLink`, `setupNow`, `saveGoals`, `reportPairing`, `bandDevice`, `authTokenKey`, `AUTOMATIC_KEY`, `emotionCapable`, `answer`, `hex` y `describe` (aplicado el 30/12).

Se mueve código sin cambiarlo; los que importan (`PairScreen`, `Diagnostic`, `BandCard`, `DayScreen`, `background`, `Root`, `Settings`, `Goals`) cambian solo su ruta.

Alternativa descartada: **`bandLink.ts` y `band.ts` importándose entre sí**. Metro avisa los ciclos y el orden de carga se vuelve frágil; por eso todo lo que toca la conexión va a `bandLink.ts`.

### 4. Un solo par de ajustes, en JSON

`packages/storage/src/settings.ts` exporta:
- `readSetting<T>(db, key)`;
- `writeSetting(db, key, value)`, donde `null` borra la clave.

`apps/mobile/localDatabase.ts` exporta las versiones atadas a la base de la pulsera, con la misma firma que hoy tienen las de `weather.ts`, que se borran. `theme.ts`, `syncDay.ts` (con la base del tipo de día) y `health-export.ts` pasan a usarlas.

Para no cambiar lo guardado, una migración local propia, después de la del registro, convierte `ui.theme` y `ui.theme.unsent` a JSON con `json_quote(value)`. Así el tema sigue siendo el mismo texto y `'1'` pasa a `"1"`, que el código lee como texto. `sync.lastSentAt` ya es un número válido en JSON.

Alternativa descartada: **un lector que pruebe JSON y, si falla, devuelva el texto**. Escondería valores corruptos.

### 5. Días y semanas locales en `packages/storage/src/local-days.ts`

Funciones, siempre en la zona del teléfono y por calendario, nunca sumando 24 h:
- `dayStart(t)`;
- `addDays(t, n)`;
- `weekStart(t)`, el lunes;
- `localDate(t)`, como `YYYY-MM-DD`.

`period-export.ts`, `DayPicker.tsx`, `Workouts.tsx`, `History.tsx` y `ExportScreen.tsx` las importan y borran sus copias. El test fija `process.env.TZ` y prueba también un cambio de horario de verano (`America/Sao_Paulo`, noviembre de 2018), para que sumar días no dependa de que Córdoba no tenga horario de verano.

### 6. Renombrar `App.tsx`

`apps/mobile/App.tsx` pasa a `Diagnostic.tsx` con `mv` (no `git mv`, que stagea) y cambia el import de `Root.tsx`.

### 7. Web: `useRoute` y `useTheme`

El panel de `apps/web/src/App.tsx` saca dos hooks a `apps/web/src/hooks.ts`:
- `useRoute()`: la ruta por `location.hash`, con su `hashchange`;
- `useTheme(token)`: el tema local, su lectura y envío a `/v1/me/preferences`, y su error.

La carga de datos, que ya cancela los pedidos viejos, no se toca.

## Risks / Trade-offs

- **[Mover `band.ts` rompe algo que solo se ve con la pulsera]** → Se mueve código sin editarlo, con typecheck y lint, y se verifica en el moto g84: lectura, conexión permanente, aviso de entrenamiento y objetivos. Sin el teléfono queda `blocked/unverified`.
- **[El registro guarda valores de salud en el teléfono]** → Solo en la base cifrada, 3 días como máximo, fuera de la exportación; cerrar sesión o entrar con una cuenta lo borra.
- **[INSERT por línea con la conexión permanente activa]** → Unas pocas líneas por minuto, en la cola de la base; se mide en el teléfono que leer y avisar no se demora.
- **[Escrituras perdidas si la app muere justo después de `log()`]** → Se aceptan. Esa última línea se puede perder, pero todo lo anterior queda, que es lo que hoy falta.
- **[La migración de `ui.theme` corre en un teléfono con valores raros]** → `json_quote` convierte cualquier texto en JSON válido; el código ya trata un tema desconocido como "system".
