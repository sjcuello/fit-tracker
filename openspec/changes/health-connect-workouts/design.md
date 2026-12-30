## Context

La motivación está en `proposal.md`, y la decisión de entrar a alcance en el ADR 0015 (`docs/adr/0015-health-connect.md`). Estado actual que condiciona el diseño:

- **Datos locales** (`packages/storage/src/database.ts`):
  - `workouts` tiene fechas en ms UTC, `revision` y `received_at`, que se actualizan solo cuando cambia algún valor (`repositories.ts:161-183`);
  - `minute_metrics` tiene pasos, calorías en cal, distancia en m, FC y SpO₂ por minuto;
  - `sleep_sessions` y `sleep_segments` tienen etapas `light|deep|rem|awake|nap|unknown` y la zona horaria de la noche.
  - En todas las tablas, `received_at` cambia con cada corrección (`repositories.ts:142,180,226,269`).
- **Lecturas**: los entrenamientos se leen después del resto en `apps/mobile/band.ts:167-175`. La misma lectura corre al tocar "Actualizar", en la conexión permanente (ADR 0014) y en la tarea de segundo plano (`apps/mobile/background.ts:33-46`, WorkManager cada 15 min).
- **App nativa**: Expo SDK 58, RN 0.88.2, nueva arquitectura, `android/` regenerada (en el gitignore), minSdk 24. Hay un módulo nativo local en Kotlin, `apps/mobile/modules/huawei-ble`, con su propio `AndroidManifest.xml` que se fusiona con el de la app.
- **Health Connect** (verificado en la documentación oficial, 2026-12-30):
  - viene con Android 14+; el SDK `androidx.health.connect:connect-client` 1.1.0 es estable, con minSdk 26 y compileSdk 36;
  - upsert con `insertRecords` y `clientRecordId` + `clientRecordVersion`, que reemplaza solo si la versión es mayor; hasta 1000 registros por llamada;
  - el método de grabación y el tipo de dispositivo son obligatorios;
  - en segundo plano los límites de llamadas son más estrictos.
  - Fuentes: https://developer.android.com/health-and-fitness/health-connect/write-data.md.txt, https://developer.android.com/health-and-fitness/health-connect/rate-limiting.md.txt, https://developer.android.com/health-and-fitness/health-connect/metadata.md.txt

## Goals / Non-Goals

**Goals:**
- Un puerto chico, el mismo para Android ahora y para iOS después (ADR 0003). Todo lo que decide qué y cómo se escribe queda en TypeScript puro y testeable con `node --test`.
- Sin migración de la base local: el progreso vive en `local_settings`.
- Las iteraciones 2 a 4 solo agregan tipos de dato. No cambian el mecanismo de la 1.

**Non-Goals:**
- Leer de Health Connect, o importar datos de otras apps.
- Exportar desde la web o la API. Health Connect es del teléfono.
- Rutas GPS (la Band 10 no tiene GPS), vueltas y segmentos (no los recibimos).
- Las métricas excluidas por la spec (estrés, HRV, respiración, FC en reposo, puntaje de sueño, metabolismo basal).

## Decisions

### 1. Módulo Kotlin propio con `connect-client`, no `react-native-health-connect`

Un módulo local nuevo, `apps/mobile/modules/health-connect`, hecho igual que `huawei-ble` (`expo-module.config.json` solo Android, `build.gradle` con `expo-module-gradle-plugin`). Expone cinco funciones: disponibilidad, permisos concedidos, pedir permisos, escribir registros y borrar lo nuestro.

- **Alternativa descartada: `react-native-health-connect` 5.2.0** (MIT). La 6.x pide RN ≥ 0.89, así que con Expo 58 corresponde la 5.x, que es la rama vieja: al pasar a Expo SDK 59 hay que migrar de librería. Además expone toda la API de Health Connect en JS, cuando solo necesitamos escribir cinco tipos de registro desde objetos planos, y agrega una capa más entre el JS y el SDK oficial.
- **Lo que se paga**: el pedido de permisos y las entradas del manifest se escriben a mano. El plugin MIT de esa librería, de unas 60 líneas, sirve de modelo; se registra en `third-party.md`.
- **iOS**: el mismo módulo JS tendrá una implementación iOS con HealthKit (iteración 5) con la misma firma. Esa firma TS es el puerto: no hace falta una interfaz extra con una sola implementación.

Firma (orientativa):
```ts
availability(): Promise<'available' | 'update_required' | 'unavailable'>;
grantedTypes(): Promise<HealthType[]>;
requestTypes(types: HealthType[]): Promise<HealthType[]>;
write(records: HealthRecord[]): Promise<{ accepted: number; rejected: { id: string; reason: string }[] }>;
removeOurs(types: HealthType[]): Promise<void>;
```
`HealthRecord` es un objeto plano y neutro (`kind`, `id`, `version`, `start`, `end`, valores). Kotlin solo lo traduce a la clase de Health Connect.

### 2. minSdk 26 con `expo-build-properties` y manifest con un config plugin local

- `connect-client` necesita minSdk 26. Se sube con `expo-build-properties` (`android.minSdkVersion: 26`), que es el camino oficial de Expo.
- Se descarta `tools:overrideLibrary` (lo usa Gadgetbridge) porque deja llamadas que fallan en tiempo de ejecución por debajo de 26 y no está claro que funcione desde el manifest de una librería.
- Los permisos `WRITE_*` y `<queries>` del paquete de Health Connect van en el manifest del módulo.
- El intent-filter `androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE` en `MainActivity` y el `activity-alias` con `VIEW_PERMISSION_USAGE`/`HEALTH_PERMISSIONS` van en un config plugin local, porque apuntan a la actividad de la app.
- La app detecta que la abrieron por ese intent y muestra el texto de privacidad, que es el mismo que el del diálogo de consentimiento.

### 3. Pedido de permisos desde el módulo Expo

`PermissionController.createRequestPermissionResultContract()` se lanza con la API de resultados de actividad de expo-modules-core. Es un riesgo técnico: se verifica en la tarea 1.3 antes de construir lo demás. Si no funciona, el plan B es lanzar el intent de Health Connect con `startActivityForResult` desde `OnActivityResult` del módulo.

Resultado de la tarea 1.3 (30/12):

- En Android 14 y después, el contrato termina en `requestPermissions` del sistema, porque los permisos de Health Connect son permisos de ejecución. Esa respuesta llega por `onRequestPermissionsResult` y el registro de resultados de Expo no la recibe, así que la promesa quedaba colgada.
- Por eso en Android 14 y después el pedido va por el servicio de permisos de Expo (`appContext.permissions.askForPermissions`), y en Android 13 y antes sigue el contrato.
- En los dos casos, lo concedido se lee después con `getGrantedPermissions`.
- Después de que la persona niega un permiso, Android no vuelve a mostrar la pantalla (`USER_FIXED`). En ese caso, "Pedir permisos" pasa a "Abrir Health Connect", que abre el inicio de Health Connect: la pantalla de permisos de una app solo la puede abrir el sistema.
- La pantalla relee lo concedido cada vez que la app vuelve al frente.

### 4. Qué se escribe: identificadores y versiones deterministas

- **Identificador**: `ft:<kind>:<deviceId>:<startMs>`.
  - `kind` es uno de `workout`, `workout-hr`, `workout-kcal`, `workout-distance`, `steps15`, `kcal15`, `distance15`, `hr60`, `spo2`, `sleep`.
  - `startMs` es el inicio del entrenamiento, del tramo o de la noche (`source_record_start`).
- **Versión**: `generation × 10^13 + max(received_at)` en ms de las filas que componen el registro. Es una suma, así que entra en un Long hasta el año 2286.
  - Reenviar lo mismo da la misma versión, y Health Connect lo ignora.
  - Una corrección sube `received_at` y reemplaza.
  - Lo viejo nunca pisa lo nuevo.
  - `generation` sube cuando una iteración cambia qué entra en un registro, y así fuerza a reescribirlo.
- **Alternativa descartada: versión = `revision`**. Un registro de tramo junta muchas filas, cada una con su propia `revision`, y la suma no es monótona si una fila se reemplaza.
- **Alternativa descartada: versión = la hora del envío**. No es determinista: cada reintento reescribiría todo y gastaría cuota.

### 5. Progreso y reanudación sin columnas nuevas

Por cada fuente (`workouts`, `minutes`, `sleep`) se guarda en `local_settings` el estado `{ done, snapshot, after }`:
- Al empezar una corrida sin `snapshot`, se fija `snapshot = max(received_at)`.
- Se envían, del más viejo al más nuevo, las filas con `done < received_at ≤ snapshot` y comienzo posterior a `after`.
- Se arma en tandas de ≤ 1000 registros de Health Connect.
- Después de cada tanda aceptada, `after` = último comienzo enviado.
- Al terminar: `done = snapshot`, `snapshot = null`.

Lo que cambie durante la corrida tiene `received_at > snapshot` y entra en la siguiente. El historial completo es `done = 0`. Un tipo recién permitido o una iteración nueva ponen `done = 0` en su fuente y suben `generation`. Si Health Connect rechaza por límite de llamadas, la corrida se corta y el estado queda en la última tanda aceptada.

- **Alternativa descartada: una columna `exported_revision` por tabla**. Pide una migración local en tres tablas y no resuelve los registros de tramo, que juntan muchas filas.

### 6. Tramos y zona horaria

- Los tramos de 15 min y de 1 h se alinean en UTC. Córdoba es UTC−3 sin horario de verano, así que también caen alineados en hora local.
- El desfase de cada registro sale de `America/Argentina/Cordoba` en ese instante. En el sueño sale de `sleep_sessions.timezone`.
- Un tramo se escribe solo si tiene al menos un minuto con dato de esa métrica: ausente no es 0.
- Las calorías por minuto se dividen por 1000 (cal → kcal).
- Health Connect exige al menos 1 paso por registro: un tramo de 0 pasos no lleva registro de pasos. En el total del día no cambia nada.

Resultado de la iteración 2 (30/12):

- Cada fuente (`workouts`, `minutes`) tiene su estado y sus tipos. Un tipo nuevo reinicia solo su fuente: dar pasos reenvía los tramos, no los entrenamientos.
- Los `workout-kcal` y `workout-distance` de la iteración 1 se borran por `clientRecordId` una sola vez, por tipo, cuando ese tipo tiene permiso. Lo pendiente queda en `health.export.cleanup`.
- Health Connect cierra su pantalla de permisos si **alguno** de los pedidos está fijado por el usuario (`USER_FIXED`), aunque ya esté concedido. Por eso `requestTypes` pide solo los que faltan.

Resultado de la iteración 3 (30/12):

- Hay tres fuentes: `workouts` (solo las sesiones), `minutes` (pasos, kcal y distancia por tramo de 15 min) y `vitals` (FC y SpO₂). `vitals` recorre las horas con algún minuto nuevo: cada hora da un registro `hr60` con una muestra por minuto con FC y un registro `spo2` por minuto con SpO₂ (inicio = fin).
- La limpieza de lo que dejó de generarse es una sola, por tipo: `health.export.removed` guarda los tipos de registro ya borrados (`workout-kcal`, `workout-distance`, `workout-hr`) y cada uno se borra una vez, cuando su tipo tiene permiso. `health.export.cleanup` ya no se lee.
- Borrar por `clientRecordId` un id que no existe no da error: la primera corrida de la iteración 3 volvió a borrar los kcal y la distancia ya borrados sin fallar.

Resultado de la iteración 4 (30/12):

- La fuente `sleep` manda cada noche cambiada entera, con id por su inicio (que no cambia si la pulsera corrige el fin) y el desfase de su zona guardada.
- La pulsera agrega un tramo despierto antes de dormirse, que termina justo en el inicio de la sesión (de 6 a 103 min en las noches guardadas), y a veces un tramo que pasa el fin. Health Connect rechaza la sesión entera ("Failed requirement"): 8 de 10 noches en la primera prueba. Los tramos se recortan a la sesión, así el inicio, el fin y la duración coinciden con la app, que tampoco cuenta ese rato.
- Un registro rechazado no se reintenta: el avance de la fuente sigue. Para reenviarlo hace falta un cambio en el dato o "Quitar de Health Connect" y encender de nuevo.
- Google Fit muestra el tiempo dormido sin los tramos despierto (28/12: 7 h 46 min), y la app la sesión entera (8 h 13): no es una diferencia de datos.

### 7. Paso de la iteración 1 a la 2 y a la 3: una sola fuente por métrica

- En la iteración 1, las kcal y la distancia de un entrenamiento son las de su resumen (`calories_raw`, `distance_raw`), comprobadas contra la pantalla de la pulsera. La FC del entrenamiento es un registro con las muestras por minuto de su ventana.
- Con la iteración 2, los tramos del día ya contienen esos minutos. Las kcal y la distancia por entrenamiento se borran por `clientRecordId` (`workout-kcal`, `workout-distance`) para no contar dos veces.
- Con la iteración 3 se borran los registros `workout-hr`.
- La sesión de ejercicio queda, y Health Connect le atribuye los datos por la ventana de tiempo.
- **Alternativa descartada: escribir desde el principio solo tramos limitados a la ventana del entrenamiento**. Un tramo de 15 min declararía minutos fuera del entrenamiento, y las kcal de la sesión no coincidirían con la pantalla de la pulsera.

### 8. Metadatos

- Dispositivo: `manufacturer "Huawei"`, `model "Band 10"`, `TYPE_FITNESS_BAND`.
- Entrenamientos: `activelyRecorded`, porque se empiezan en la pulsera.
- Tramos, FC, SpO₂ y sueño: `autoRecorded`.

### 9. Cuándo corre

`exportToHealth()` corre en JS justo después de guardar una lectura de la pulsera (`band.ts`, por cualquiera de los tres caminos), sin esperar al envío al servidor y con sus errores aislados. Una bandera en memoria evita dos corridas a la vez dentro del proceso; es un `ponytail:` por si algún día hay más de un proceso JS.

### 10. Correspondencia de tipos

`healthActivity(code)` vive en `packages/contracts`, junto a `workoutName`, y devuelve un tipo neutro (`walking`, `strength_training`, `other`, …). Kotlin lo traduce a `ExerciseSessionRecord.EXERCISE_TYPE_*`, y Swift lo traducirá a `HKWorkoutActivityType`.
- La tabla sale de Gadgetbridge (`HuaweiWorkoutGbParser.java:349-376` y `WorkoutSyncerUtils.kt:100-219`, b7bbf2c3b). Solo números, como en `workout-types`.
- Comprobados en la Band 10: 2 y 140.

### 11. Ajustes

- Fila "Health Connect" en Tus datos, con el estado en una línea.
- Pantalla propia con:
  - el interruptor ("Enviar a Health Connect");
  - la línea de estado y su error;
  - el avance del historial;
  - los tipos sin permiso con "Pedir permisos";
  - "Quitar de Health Connect".
- Sigue `app-settings` en diálogos, errores en el lugar y tocables de 48 dp.

## Risks / Trade-offs

- **[Los datos salen del teléfono por otras apps]** Google Health los guarda en la cuenta de Google, y lo mismo pueden hacer otras apps y el backup de Health Connect. → Santiago lo aceptó (2026-12-30). El diálogo y la política lo dicen. El interruptor es por teléfono, así que Meli decide en el suyo.
- **[Permiso en una app instalada fuera de Play]** La declaración de Play Console es para publicar en Play. Gadgetbridge (F-Droid) escribe en Health Connect, pero hay un caso de GrapheneOS sin resolver. → La tarea 1.3 lo prueba primero en el moto g84; si falla, se frena el change.
- **[Pedido de permisos desde un módulo Expo]** → Prueba temprana (tarea 1.3) con plan B (decisión 3).
- **[Kcal activas o totales]** No sabemos si `calories_raw` es activo o total. → Igual que Gadgetbridge: activas (`RecordedWorkoutSyncer.kt`). Se anota en `DEVICE_CAPABILITIES.md` lo que muestre Google Health.
- **[Entrenamientos `experimental`]** La caminata de 3374 s que "quedó corriendo" se exporta tal cual. → Health Connect muestra lo mismo que la app. Si un día se corrige en la app, la versión sube y se reemplaza.
- **[Doble conteo dentro de la misma app]** No está verificado si Health Connect suma registros superpuestos de una misma app. → La decisión 7 evita la superposición. La prueba física de la iteración 2 compara el total del día.
- **[Límites de llamadas del historial]** Los números no están publicados. → Tandas de 1000, corte al primer rechazo y reanudación (decisión 5). Al encender se envía el historial en primer plano, mientras la pantalla está abierta.
- **[Se borran solo los datos propios]** Que el borrado por rango de tiempo afecte solo a lo de esta app no está verificado. → Se prueba con datos de otra app en la tarea 1.10.
- **[Reloj del teléfono]** La versión depende de `received_at`. Un reloj que retrocede podría dejar una corrección sin aplicar. → Es raro con la hora de red; se marca `ponytail:`.

## Migration Plan

- Sin migración de base de datos ni de contrato.
- Se instala con `pnpm install:phone`, que regenera `android/` con el nuevo minSdk y el plugin.
- Volver atrás: "Quitar de Health Connect" y desinstalar el módulo. Como la base local no cambia, nada más queda tocado.

## Open Questions

- ¿Google Health muestra el título de la sesión, o solo el tipo? Se anota en la prueba física. No cambia lo que se escribe.
- Cifras reales de los límites de llamadas en segundo plano: se observan en la prueba del historial.
