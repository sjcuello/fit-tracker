## 0. Preparación

- [x] 0.1 Cambiar el maestro §53 (sacar "Health Connect/HealthKit como destino" de "Fuera de MVP", con referencia al ADR 0015) y agregar en §260 que Health Connect también es destino. Verificar: `rg -n "Health Connect" docs/CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md` muestra §53 apuntando a `docs/adr/0015-health-connect.md`
- [ ] 0.2 Pasar el ADR 0015 de "propuesto" a "aceptado" al cerrar la tarea 1.10. Verificar: el encabezado del ADR dice "aceptado" con fecha

## 1. Iteración 1: base y entrenamientos

- [x] 1.1 Agregar `expo-build-properties` (dependencia de `apps/mobile`, como la deja `expo install`, `android.minSdkVersion: 26` en `app.json`) y `androidx.health.connect:connect-client` 1.1.x en el `build.gradle` del módulo nuevo. Verificar: `pnpm install` sin errores y `pnpm --filter @fit-tracker/mobile typecheck` en verde
- [x] 1.2 Crear el módulo local `apps/mobile/modules/health-connect`:
  - `expo-module.config.json` solo Android;
  - `build.gradle`;
  - `AndroidManifest.xml` con los `WRITE_EXERCISE`, `WRITE_HEART_RATE`, `WRITE_DISTANCE`, `WRITE_ACTIVE_CALORIES_BURNED` y `<queries>` de `com.google.android.apps.healthdata`;
  - un config plugin local para el intent-filter de la política en `MainActivity` y el `activity-alias` de `VIEW_PERMISSION_USAGE`.

  Verificar: después de `pnpm install:phone`, el manifest fusionado (`apps/mobile/android/app/build/intermediates/merged_manifests/debug/**/AndroidManifest.xml`) tiene los cuatro permisos, el alias y `minSdkVersion 26`
- [x] 1.3 **Física (moto g84), bloqueante.** Implementar `availability`, `grantedTypes` y `requestTypes` (decisión 3, con su plan B) y probar en el teléfono, con la app instalada fuera de Play:
  - `availability` da `available`;
  - aparece la pantalla de permisos de Health Connect;
  - lo concedido vuelve a JS;
  - el enlace de la política abre la app.

  Anotar el resultado en `docs/DEVICE_CAPABILITIES.md`. Si la pantalla de permisos no aparece, frenar el change y avisar a Santiago. Queda `blocked/unverified` hasta hacerlo
- [x] 1.4 `healthActivity(code)` en `packages/contracts` (junto a `workoutName`), con la tabla neutra tomada de Gadgetbridge (decisión 10). Verificar: `pnpm --filter @fit-tracker/contracts test` pasa con casos 2 → `walking`, 140 → `strength_training`, 224 → `other`, 250 → `other` y `undefined` → `other`
- [x] 1.5 Armar los registros de entrenamiento en `packages/storage` (nuevo `healthExport.ts`):
  - sesión con título `workoutName`;
  - `workout-hr` con las muestras por minuto de la ventana;
  - `workout-kcal`, `workout-distance`;
  - identificador `ft:<kind>:<deviceId>:<startMs>`;
  - versión `generation × 10^13 + max(received_at)`;
  - solo `huawei_history`.

  Verificar con `pnpm --filter @fit-tracker/storage test`:
  - un entrenamiento sin kcal no produce `workout-kcal`;
  - un minuto sin FC no produce muestra;
  - distancia 0 se escribe como 0;
  - un entrenamiento `simulator` no produce nada;
  - la misma fila da la misma versión dos veces;
  - una corrección da una versión mayor
- [x] 1.6 Agregar a `healthExport.ts` el estado `{ done, snapshot, after }` en `local_settings`, las tandas de ≤ 1000 registros y la reanudación (decisión 5), contra un puerto falso. Verificar con tests:
  - 1.200 registros salen en tandas de 1000 y 200;
  - un rechazo por límite deja `after` en la última tanda aceptada y la corrida siguiente sigue desde ahí sin reenviar;
  - un registro rechazado no frena los demás y queda contado;
  - una corrida sin cambios no llama a `write`;
  - `done = 0` reenvía todo
- [x] 1.7 Implementar en Kotlin `write` y `removeOurs` para los cuatro tipos:
  - traducción neutra → `ExerciseSessionRecord` con `EXERCISE_TYPE_*` y título, `HeartRateRecord`, `ActiveCaloriesBurnedRecord`, `DistanceRecord`;
  - `Metadata.activelyRecorded(clientRecordId, clientRecordVersion, Device("Huawei", "Band 10", TYPE_FITNESS_BAND))`;
  - desfase de `America/Argentina/Cordoba`;
  - rechazos por registro devueltos a JS.

  Verificar: `pnpm install:phone` compila, y la prueba de la tarea 1.10
- [x] 1.8 Llamar `exportToHealth()` después de guardar cada lectura en `apps/mobile/band.ts`, cuando corre al tocar "Actualizar", en la conexión permanente y en la tarea de `background.ts`:
  - errores aislados;
  - una corrida a la vez (bandera en memoria con `ponytail:`);
  - detalle en el registro de Diagnóstico.

  Verificar: `pnpm --filter @fit-tracker/mobile typecheck` y `pnpm lint` en verde, y la tarea 1.10
- [x] 1.9 Agregar la fila "Health Connect" en Tus datos y su pantalla:
  - interruptor apagado por defecto;
  - diálogo de consentimiento con el texto de la spec;
  - permisos y permisos parciales con "Pedir permisos";
  - estado no disponible o con actualización;
  - línea de estado con hora, cantidad y rechazados, y errores con "Reintentar";
  - avance del historial;
  - "Quitar de Health Connect" con confirmación;
  - el mismo texto como pantalla de política cuando la abre Health Connect.

  Verificar: `pnpm lint` y `pnpm --filter @fit-tracker/mobile typecheck` en verde
- [ ] 1.10 **Física (moto g84), `blocked/unverified` hasta hacerla.** Con la pulsera de Santiago:
  - encender (Cancelar deja todo apagado; Activar abre los permisos);
  - el historial completo llega en tandas y el avance se ve;
  - en Health Connect → Datos y acceso → Ejercicio están las sesiones con tipo, título, horarios, kcal, distancia y FC iguales a la app (incluidos el levantamiento de pesas del 22/12, tipo 140, y una caminata tipo 2);
  - un entrenamiento nuevo hecho en la pulsera llega en segundo plano con la pantalla apagada;
  - dos "Actualizar" seguidos no duplican;
  - quitar el permiso de FC muestra "Sin permiso: frecuencia cardíaca";
  - "Quitar de Health Connect" borra lo de esta app y deja lo de otra (por ejemplo, pasos cargados a mano en Google Health);
  - anotar si Google Health muestra el título y las kcal.

  Registrar fecha, pasos y resultado en `docs/DEVICE_CAPABILITIES.md`

  30/12, hecho con los entrenamientos ya guardados (ver `DEVICE_CAPABILITIES.md`): encender, historial, tipos y valores del 22/12 y del 29/12, sin duplicados al reenviar, FC negada, "Quitar". Falta: un entrenamiento nuevo en segundo plano con la pantalla apagada, dos "Actualizar" seguidos con un entrenamiento nuevo, y qué muestra Google Health. Google Fit (lee Health Connect) muestra el 22/12 "Levantamiento de pesas" 13:42, 19 min, y las caminatas como "Caminata al aire libre" con la distancia de los tramos; no muestra las kcal en la lista. Queda solo lo del entrenamiento nuevo
- [x] 1.11 Actualizar la documentación:
  - `docs/DEVICE_CAPABILITIES.md`: fila "Exportación a Health Connect (entrenamientos)" con el estado probado;
  - `docs/REUSE_MATRIX.md`: tabla de tipos de Gadgetbridge y plugin de manifest de `react-native-health-connect`;
  - `docs/third-party.md`: `connect-client` (Apache-2.0), Gadgetbridge (AGPLv3, solo números) y `react-native-health-connect` (MIT, patrón del plugin);
  - `docs/PROGRESS.md`.

  Verificar: `rg -n "Health Connect" docs/DEVICE_CAPABILITIES.md docs/REUSE_MATRIX.md docs/third-party.md docs/PROGRESS.md` encuentra las cuatro
- [x] 1.12 Correr `pnpm lint`, `pnpm typecheck` y `pnpm test` y anotar la salida real. Correr `/ponytail-review` sobre la iteración. Dejar el mensaje de commit listo, sin commitear

## 2. Iteración 2: actividad del día

- [x] 2.1 Agregar a `healthExport.ts` los registros `steps15`, `kcal15` y `distance15` desde `minute_metrics`:
  - tramos de 15 min alineados en UTC;
  - suma de deltas;
  - cal → kcal;
  - un tramo sin datos no se escribe.

  Verificar con tests: un día sintético con 5.570 pasos suma 5.570 en los tramos; 208.000 cal dan 208 kcal; una hora sin minutos no produce registros
- [x] 2.2 Implementar el paso desde la iteración 1: subir `generation` de la fuente `minutes`, poner `done = 0` y, una sola vez, `removeOurs` por `clientRecordId` de los `workout-kcal` y `workout-distance` ya escritos, que dejan de generarse. Verificar con un test contra un puerto falso: después de la transición no queda ningún `workout-kcal` ni `workout-distance`, y las sesiones siguen
- [x] 2.3 Agregar `WRITE_STEPS` al manifest y `StepsRecord` en Kotlin (`autoRecorded`), y pedir el permiso nuevo desde la pantalla. Verificar: `pnpm install:phone` compila y el manifest fusionado tiene `WRITE_STEPS`
- [ ] 2.4 **Física (moto g84), `blocked/unverified` hasta hacerla.**
  - los pasos de esta app en Health Connect para un día completo coinciden con la app y con la pulsera;
  - las kcal del día son la suma de los tramos, sin sumar aparte las del entrenamiento (comparar el total de Google Health con la app);
  - la hora de carga queda sin registros.

  Anotar en `docs/DEVICE_CAPABILITIES.md`

  30/12, parcial: el permiso de pasos se pidió solo y se concedió; la primera corrida borró los kcal y distancia por entrenamiento y escribió 734 tramos de kcal y distancia; al dar pasos, 1.045 registros. Falta comparar los pasos y las kcal de un día completo con la app (el teléfono se desconectó de adb durante la comparación)
- [x] 2.5 Actualizar `docs/DEVICE_CAPABILITIES.md` y `docs/PROGRESS.md`. Correr `pnpm lint`, `pnpm typecheck` y `pnpm test` con la salida real. Dejar el mensaje de commit listo

## 3. Iteración 3: FC y SpO₂ del día

- [x] 3.1 Agregar a `healthExport.ts` los registros `hr60` (una muestra por minuto con FC, en tramos de 1 h) y `spo2` (uno por medición), y el paso desde la iteración 1: borrar los `workout-hr`. Verificar con tests: 40 minutos con FC en una hora dan 40 muestras; un minuto sin SpO₂ no produce registro; después de la transición no queda ningún `workout-hr`
- [x] 3.2 Agregar `WRITE_OXYGEN_SATURATION` al manifest y `OxygenSaturationRecord` en Kotlin, y pedir el permiso nuevo. Verificar: `pnpm install:phone` compila y el manifest fusionado tiene el permiso
- [ ] 3.3 **Física (moto g84), `blocked/unverified` hasta hacerla.**
  - la FC de una hora en Health Connect coincide con el gráfico de la app;
  - una medición de SpO₂ de la tarde aparece con su hora y su valor;
  - el entrenamiento no muestra muestras de FC repetidas.

  Anotar en `docs/DEVICE_CAPABILITIES.md`

  30/12, parcial: "Pedir permisos" mostró solo Saturación de oxígeno; concedido, 935 registros. En Health Connect, la FC del 22/12 aparece por hora (13:00–14:00: 65–78; 14:00–15:00: 65–110) y ya no está el registro de FC del entrenamiento (13:42–14:00), así que no hay muestras repetidas. Las SpO₂ de la tarde aparecen con su hora (14:40 97 %, 14:50 99 %, 15:10 99 %, 15:21 96 %), dentro del rango del día de la app (94–99 %). Falta comparar una hora de FC y una SpO₂ puntual minuto a minuto contra la app
- [x] 3.4 Actualizar `docs/DEVICE_CAPABILITIES.md` y `docs/PROGRESS.md`. Correr `pnpm lint`, `pnpm typecheck` y `pnpm test` con la salida real. Dejar el mensaje de commit listo

## 4. Iteración 4: sueño

- [x] 4.1 Agregar a `healthExport.ts` el registro `sleep` por noche, con la zona horaria guardada y las etapas (`light` → ligero, `deep` → profundo, `rem` → REM, `awake` → despierto, `nap` → durmiendo, `unknown` → desconocido), sin HRV, respiración ni puntaje. Verificar con tests: una noche de 24 tramos da 24 etapas con los mismos bordes; una noche corregida da una versión mayor y el mismo identificador; ningún registro lleva HRV ni respiración
- [x] 4.2 Agregar `WRITE_SLEEP` al manifest y `SleepSessionRecord` en Kotlin (`autoRecorded`), y pedir el permiso nuevo. Verificar: `pnpm install:phone` compila
- [x] 4.3 **Física (moto g84), `blocked/unverified` hasta hacerla.** Una noche en Health Connect y en Google Health tiene las mismas etapas y horarios que la app. Anotar en `docs/DEVICE_CAPABILITIES.md`

  30/12: la noche del 28/12 en Health Connect tiene los 31 tramos guardados, con sus horarios, sin el despierto previo a dormirse; la de hoy, 01:58–09:32, 7 h 34 como la app. Google Fit muestra las dos noches con esos horarios. Las etapas se compararon contra los datos guardados (la base local), no contra el gráfico de la app
- [x] 4.4 Actualizar `docs/DEVICE_CAPABILITIES.md` y `docs/PROGRESS.md`. Correr `pnpm lint`, `pnpm typecheck` y `pnpm test` con la salida real. Dejar el mensaje de commit listo

## 5. Iteración 5: iPhone (Meli), change propio

- [ ] 5.1 **`blocked`: necesita autorización de Santiago para instalar en iPhone.** Abrir el change `apple-health-export`:
  - implementación iOS del mismo módulo (HealthKit: `HKWorkout`, FC, pasos, kcal, distancia, SpO₂ y sueño, con `HKMetadataKeySyncIdentifier`/`HKMetadataKeySyncVersion`, a verificar en la documentación de Apple);
  - los mismos tipos neutros de `healthActivity`;
  - su prueba en el iPhone de Meli.

  Verificar: el change existe y `pnpm -s exec openspec validate apple-health-export` pasa

## 6. Cierre

- [x] 6.1 Actualizar `docs/PROGRESS.md` con el estado de cada iteración (hecha o `blocked/unverified`) y confirmar que `docs/REUSE_MATRIX.md`, `docs/third-party.md` y `docs/DEVICE_CAPABILITIES.md` reflejan lo probado. Verificar: `pnpm -s exec openspec validate health-connect-workouts` pasa
