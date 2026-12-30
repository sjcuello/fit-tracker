# Matriz de reutilización

Inventario de soluciones comunitarias por feature (maestro §2.1). **Evidencia comunitaria, no pruebas propias**: el estado real de nuestra unidad va en `DEVICE_CAPABILITIES.md`. Detalle con rutas y líneas en `docs/research/2026-12-19-*.md`. Revisiones fijadas en `third-party.md`.

Abreviaturas: **GB** = Gadgetbridge upstream `b7bbf2c3b`; **BHS** = Band Health Sync `e7e6883`; **SAA** = fork SAA `bbee6dbbc`; **HW** = Huawhoop `b14531b` (sin licencia: solo hallazgos). Rutas GB: `D/` = `app/src/main/java/nodomain/freeyourgadget/gadgetbridge/devices/huawei/`, `S/` = `.../service/devices/huawei/`, `T/` = `app/src/test/java/nodomain/freeyourgadget/gadgetbridge/`.

Decisiones: **usar** (tal cual) · **adaptar** · **portar** (a TS, `packages/protocols`) · **reimplementar** (original, a partir de hallazgos) · **investigar**.

## Protocolo y conexión

| Feature | Proyecto / archivo | Evidencia | Modelo probado | Licencia | Decisión | Test de equivalencia |
|---|---|---|---|---|---|---|
| Identificación Band 10 | GB `D/huaweiband10/HuaweiBand10Coordinator.java`, `D/HuaweiConstants.java:88` (nombre `huawei band 10-.*`) | Código + test de nombre (`T/devices/BluetoothNameTest.java:369`) | Band 10 (issue #6027, "experimental") | AGPLv3 | portar (regex) | test de nombres |
| Transporte GATT | GB `D/HuaweiConstants.java:25-27`: servicio `FE86`, write `FE01`, notify `FE02`; HW lo confirma en Band 10 | Código GB + HW | Band 10 (HW) | — (hecho de protocolo) | reimplementar en `BleTransport` nativo | descubrimiento GATT real |
| MTU / slicing | GB `S/requests/Request.java:208-219`; LinkParams tags 0x02 (sliceSize) / 0x03 (mtu) | Código | Huawei LE genérico | AGPLv3 | **portado** (`packages/protocols`, change `huawei-codec`) | vectores de `TestHuaweiPacket` |
| Framing + CRC16 | GB `D/HuaweiPacket.java`, `util/CheckSums.java` (CRC-16/XMODEM) | Código + tests | genérico | AGPLv3 | **portado** (`packages/protocols`, change `huawei-codec`) | `T/devices/huawei/TestHuaweiPacket` |
| TLV + VarInt | GB `D/HuaweiTLV.java` | Código + tests | genérico | AGPLv3 | **portado** (`packages/protocols`, change `huawei-codec`) | `TestHuaweiTLV`, `TestVarInt` |
| Cifrado AES-GCM / CBC | GB `D/HuaweiCrypto.java`; IV 12 random + contador 4 BE | Código + tests (clave/IV en cero, deterministas) | genérico | AGPLv3 | **portado** sobre WebCrypto inyectable (change `huawei-codec`); CBC verificado con vectores GB, GCM solo ida y vuelta | `TestHuaweiTLV.testEncrypt/testDecrypt`; GCM pendiente de captura propia |
| Auth HiChain (+ PIN) / HiChainLite / normal | GB `S/HuaweiSupportProvider.java:497-860`, `GetHiChainRequest` (0x01/0x28), PinCode 0x01/0x2C | Código; HW documenta HiChain3 + PIN en Band 10 | Band 10 (HW, firmware `5.0.0.157`) | AGPLv3 | **portado** (HiChain; Lite/normal/PAKE no), `packages/protocols`, change `huawei-auth` | verificado contra captura propia (2026-12-19, replay byte a byte); vectores no secretos en `__fixtures__/band10-capture.ts` |
| Reconexión sin PIN | GB (reusa `authkey` persistido); HW igual | Código | Band 10 (HW) | AGPLv3 | portar; `authkey` en Keychain/Keystore | prueba física |
| Descubrimiento de capacidades | GB `D/HuaweiState.java` (`supportsCommandForService`, `supportsExpandCapability`); 0x01/0x02, 0x01/0x03, 0x01/0x37 | Código; HW: comando no anunciado rompió la sesión | Band 10 (HW) | AGPLv3 | **portado** (`packages/protocols`, change `huawei-capabilities`, vectores de GB); **gatear todo comando por bitmap** | bitmaps crudos de la Band 10 (próxima captura) |
| Recuperación de reconexión / watchdog | BHS (`docs/PATCHES.md`: watchdog de sync colgada a 5 min) | Código | Band 10 (BHS) | AGPLv3 | adaptar (idea) | prueba física |

## Datos

| Feature | Proyecto / archivo | Evidencia | Modelo probado | Licencia | Decisión | Test de equivalencia |
|---|---|---|---|---|---|---|
| Firmware / modelo / batería | GB 0x01/0x07, 0x01/0x08; fix Band 10 sin tag de batería (`c3e07cecc`) | Código + test | Band 10 | AGPLv3 | portar | vector del fix |
| Pasos + FC/SpO2/FC reposo por minuto | GB 0x07/0x0A–0x0B (`FitnessData.StepResponse`); HW: 257 registros reales | Código + test + artefacto HW | Band 10 (HW) | AGPLv3 | **portado** (`packages/protocols`, change `huawei-steps-heart-rate`; valores sin signo) | `T/.../packets/TestFitnessData` (pasan); valores propios pendientes (paso 8) |
| FC "casi en vivo" | BHS: re-pedir 0x07/0x0A–0x0B cada 3 min | Código | Band 10 (BHS) | AGPLv3 | adaptar | prueba física |
| FC en vivo puntual | BHS 0x19/0x01 (abre 1 / cierra 2), muestras en 0x19/0x03, timeout 20 s. **GB no tiene streaming de FC.** | Código | Band 10 (BHS) | AGPLv3 | portar | prueba física |
| Sueño básico | GB 0x07/0x0C–0x0D; HW: fragmentario | Código | Band 10 (HW: pobre) | AGPLv3 | no elegido: fragmentario en HW; soporte en `band-s1` sin probar (la consulta de capacidades no pregunta por `0x0C–0x0D`) | — |
| Descarga de archivos `0x2C` (new sync) | GB `D/packets/FileDownloadService2C.java`, `S/HuaweiFileDownloadManager.java`, `S/requests/GetFile*Request.java`; HW: `sequence_data` por `0x2C` en Band 10, `0x7F` OK junto a metadatos | Código (sin tests upstream) + hallazgo HW | Band 10 (HW) | AGPLv3 | **portado** (`packages/protocols`, change `huawei-file-download`) | pulsera simulada (sin vectores upstream) |
| Sueño TruSleep (archivos) | GB `D/HuaweiTruSleepParser.java`, `S/HuaweiFileDownloadManager.java` | Código + `TestHuaweiTruSleepParser` | genérico | AGPLv3 | investigar: el parser de GB no calcula etapas (`FIXME`); el diccionario 700013 cubre el caso | test del parser |
| Resumen de sueño por diccionario (700013): etapas, HRV `avgHrv`, SpO2, respiración, score | GB `D/HuaweiSequenceDataFileParser.java` + `HuaweiTrueSleepSequenceDataParser.java` (gate expandCap 143); HW lo probó | Código + artefacto HW (2 noches con HRV 19/48 ms) | Band 10 (HW) | AGPLv3 | **portado** (`packages/protocols`, change `huawei-sleep-sequence`; descarga en `huawei-file-download`) | tests desde el formato (sin vectores upstream); noche real pendiente |
| HRV diccionario 500044 | GB `S/p2p/dictionarysync/HuaweiDictionarySyncHRV.java` (gate expandCap 235) | HW: **falló** (`186a4`, bit 235 en false) | Band 10 (HW) | AGPLv3 | investigar en nuestro firmware | capability bit |
| Estrés | GB 0x20/0x09 (setting) + archivos; HW: contradictorio entre FINDINGS y AUDIT | Código | dudoso | AGPLv3 | investigar | — |
| Objetivos de actividad | GB `S/datasync/HuaweiDataSyncGoals.java`, `D/packets/DataSync.java` (DataSync `0x37/0x01`, `hw.sport.config` ↔ `in.huawei.motion`) | Código + prueba propia: la Band 10 manda los objetivos al cambiarlos en ella y no responde la consulta (29/12) | Band 10: fijar calorías visto en la pulsera; el de pasos no se muestra | AGPLv3 | portado: `packages/protocols/src/huawei/goals.ts` (change `band-goals`) | `goals.test.ts`, contra los bytes reales del 29/12 |
| Workouts | GB servicio 0x17, `D/packets/Workout.java` | Código + `TestWorkout` | genérico | AGPLv3 | portar (Fase 4) | test |
| Nombres de tipo de entrenamiento | GB `S/HuaweiWorkoutGbParser.java`, enum `HuaweiActivityType` (código → deporte) | Código GB; en Band 10 coinciden 2 (caminata) y 140 (fuerza) contra la pantalla de resumen (2026-12-22) | Band 10 (2 de ~110 códigos) | — (hecho de protocolo) | reimplementar: solo los números; nombres en español propios en `packages/contracts/src/workouts.ts` (change `workout-types`) | test de `workoutName` |
| RRI + SQI | GB `D/packets/HrRriTest.java` (0x19/0x01 tipo 3/4, datos 0x19/0x05); SAA opt-in | HW: 0 muestras antes del reset y 81 RR en ~62 s después (Band 10, `FINDINGS.md:44,56`); nuestra calibración: 58 RR en 60 s (2026-12-21); SAA: Band 9. Mantiene la pantalla encendida | Band 9 | AGPLv3 | investigar (Fase 6) | prueba física opt-in |
| Acelerómetro RAW (DvLite) | SAA `DvLiteSensor.java`, `SendDvLiteSensorControlRequest.java`: servicio 0x30, int16 LE, 0.0023928226 m/s²/LSB, ~100 Hz | Código + releases | Band 9 (Band 10 sin evidencia, opt-in) | AGPLv3 | investigar (Fase 6) | prueba física opt-in |
| ECG | HW: no existe servicio 0x23 | — | Band 10 | — | excluido | — |
| Tipo de ejercicio en Health Connect | GB `S/HuaweiWorkoutGbParser.java` (código Huawei → `ActivityKind`) + `util/healthconnect/syncers/WorkoutSyncerUtils.kt:100-219` (`ActivityKind` → `EXERCISE_TYPE_*`), b7bbf2c3b | Código GB; en Band 10 y Health Connect: 2 → caminata, 140 → fuerza, 255 → otro (30/12) | Band 10 | AGPLv3 (solo los números) | reimplementar: tabla propia `healthActivity` en `packages/contracts`, sin adivinar (pádel queda "otro") | `contracts.test.ts` |
| Política de privacidad para Health Connect | `react-native-health-connect` (config plugin: intent-filter `ACTION_SHOW_PERMISSIONS_RATIONALE` y `activity-alias` de `VIEW_PERMISSION_USAGE`) | Documentación de Health Connect + código | moto g84 / Android 15 | MIT | reimplementar el patrón en `apps/mobile/modules/health-connect/plugin.js` | prueba física |

## Sincronización y backend

| Feature | Proyecto / archivo | Evidencia | Licencia | Decisión |
|---|---|---|---|---|
| Subida a servidor propio | BHS `util/selfhostedhealth/*.kt` + servidor `xiaoyou5602/health-mcp` (MIT) | Código + tests de contrato | AGPLv3 / MIT | adaptar ideas: cursores por dispositivo, look-back 24 h, retry 5xx/429. **No** su idempotencia (merge sin clave): la nuestra es `batchId` + hash + revisiones (maestro §8) |
| Sueño en la fecha de despertar | BHS | Código | AGPLv3 | coincide con el maestro §7.1 |

## Escrituras al dispositivo (riesgo para la política "solo lectura primero")

| Herramienta | Escribe al conectar | Fuente |
|---|---|---|
| GB upstream | **TruSleep OFF y respiración nocturna OFF en cada conexión** (pref por defecto false), hora, info de usuario, DND off, recordatorio de actividad off, auto-update OTA false, ubicación de uso, idioma/formato, zona, notificaciones, objetivo de pasos, zonas FC, código de país, agreements; alarmas sobrescritas en la primera conexión si la banda no las edita | `S/HuaweiSupportProvider.java:1091` y research GB §6 |
| BHS | Igual que GB salvo TruSleep/respiración (solo con acción explícita) | `docs/PATCHES.md` |
| HW | Hora, cuenta extendida, agreements, archivo de feature-config (país "IN" por defecto), activa TruSleep/FC/SpO2 automáticas | research HW §6 |

Conclusión: **ninguna herramienta existente hace un pairing sin escrituras**. Para nuestro adaptador, el perfil de diagnóstico se detiene después de SupportedCommands/ExpandCapability (más SetTime opcional).

## Gaps (ingeniería nueva justificada)

- Transporte BLE nativo para RN (Android/iOS): ninguna referencia es RN/iOS.
- Vectores end-to-end de HiChain: no existen en GB; requieren captura propia redacted.
- Comportamiento de background en iOS: sin referencia comunitaria.
- Todo el pipeline offline-first (SQLite, outbox, API, PostgreSQL): propio, según el maestro.
