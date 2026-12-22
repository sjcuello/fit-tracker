# Capacidades del dispositivo — Huawei Band 10

Resultados de **pruebas propias** con nuestra unidad (maestro §2.4). La evidencia comunitaria va en `REUSE_MATRIX.md`, no acá: una capacidad solo pasa a `supported` con muestras propias verificables.

Estados: `unknown` · `supported` · `unsupported` · `experimental` · `failed_on_current_firmware` · `not_tested_on_platform`.

## Unidades

IDs pseudonimizados. Nunca MAC, número de serie, ID de cuenta Huawei ni claves en el repo: MAC, serie y nombre BLE completo de cada unidad viven en `.env.local` (gitignoreado).

> Huawhoop probó otra variante y otro firmware (`Nora-B29FB`, `5.0.0.157(SP2C00M04)`): su evidencia no se transfiere automáticamente a `NOR-B19` / `5.0.0.167`.

| ID | Dueño | Modelo comercial | Nombre BLE | Firmware | Teléfono / OS | Huawei Health | Pairing actual | Comprada |
|---|---|---|---|---|---|---|---|---|
| `band-s1` | Santiago | Huawei Band 10, modelo `NOR-B19` | `HUAWEI Band 10-***` (sufijo = últimos dígitos de la MAC; valores reales en `.env.local`) | HarmonyOS `5.0.0.167(C00M07)` (producto `Nora-B19FB`) | motorola moto g84 5G, Android 15 (API 35) | desinstalada (2026-12-19) | Band Health Sync v0.92.10 (banda reseteada de fábrica en el proceso, 2026-12-19) | sí |
| `band-m1` | Meli | Huawei Band 10 | — | — | iPhone (modelo/iOS pendiente) | — | — | no (no se presupone) |

## Matriz de capacidades

| Capacidad | Android | iOS | Fuente comunitaria (ver REUSE_MATRIX) | Última prueba |
|---|---|---|---|---|
| Scan / advertising | unknown | unknown | Gadgetbridge, Huawhoop | — |
| Descubrimiento GATT (fe01/fe02) | unknown | unknown | Gadgetbridge, Huawhoop | — |
| Pairing / autenticación | **verificado** (HiChain3 + PIN; con reset de fábrica) | unknown | Gadgetbridge | — |
| Reconexión sin re-pair | observado una vez (21:07, tras un corte) | unknown | Gadgetbridge | — |
| Modelo, firmware, batería | **verificado** | unknown | Gadgetbridge | — |
| FC en vivo (BPM) | unknown | unknown | Gadgetbridge, Huawhoop | — |
| FC histórica | **verificado** (2026-12-20, una muestra: 72 lpm a las 21:10 igual en la pulsera y en la app); muestras cada 5–10 min | unknown | Gadgetbridge, Band Health Sync | — |
| Pasos / actividad / calorías | pasos **verificados** (2026-12-20: 5.570 en la pulsera y en la app, día completo); calorías **verificadas** (minutos en cal, total del día en kcal: 208 en la pantalla, el total y la suma de minutos); distancia en metros, total del día igual a la pantalla (3.274 m, 3,27 km) pero la suma de minutos da 3 % más (3.379 m), así que unverified; el total del día de pasos (`0x07/0x03`) da 5.384 contra 5.570 de la pantalla y los minutos | unknown | Gadgetbridge | — |
| Sueño (sesión + etapas) | **verificado** (2026-12-20): una noche con resumen, puntaje y 24 tramos, sin escribir TruSleep | unknown | Gadgetbridge, Huawhoop | — |
| HRV nocturna (`avgHrv`) | llega en el resumen de la noche (2026-12-20: 78 ms; las líneas de base min/max no vinieron); sin comparar con la pantalla de la pulsera | experimental | Huawhoop | — |
| SpO2 histórica | medición automática **activada** (2026-12-20 22:05, escritura `0x07/0x24` aprobada por Santiago, la pulsera respondió sin error); las muestras llegan en los registros por minuto, cada ~10 min, 95–99 % (12 minutos hasta el 21/12 00:10). Sin comparar todavía con la pantalla de la pulsera | experimental | Gadgetbridge, Huawhoop | — |
| Respiración nocturna | llega en el resumen de la noche (2026-12-20: 14 por minuto); sin comparar con la pantalla de la pulsera | experimental | Huawhoop | — |
| Estrés | calibración desde la app (21/12: 58 RR, puntaje 25) y `0x20/0x09` aceptados; mediciones automáticas cada ~30 min en `rrisqi_data.bin`, iguales a la pantalla de la pulsera | supported | Gadgetbridge, Huawhoop | — |
| Clima (escritura) | `0x0F`: inicio `0x09` (aunque no se declara), unidad, soporte, actual y pronóstico aceptados (21/12 09:53); la pulsera muestra lo mismo que Open-Meteo, salida y puesta del sol incluidas | supported | Gadgetbridge, Huawhoop | — |
| Workouts | cantidad (`0x17/0x07`) y totales leídos: el #4 (2026-12-21, 22:41–22:55: 797 s, 441 pasos, 280 m, FC 76–108, calorías 41 sin unidad confirmada); no se ve en la pulsera, falta comparar con una pantalla de resumen (`workout-screens` 0.1). Se guardan, suben y se ven en Historial y en Día desde el 21/12 (`workout-screens`), con calorías y distancia ocultas hasta confirmar sus unidades. `0x17` declara `01 04 06 07 0b 0c 12 15 17`: los totales (`0x08`) responden sin declararse | experimental | Gadgetbridge | — |
| RRI / intervalos ópticos + SQI | `rrisqi_data.bin` (`0x2C` tipo 0x10) trae las mediciones automáticas de estrés (~cada 30 min, algoritmo 8021) y la calibración recibe RR en vivo por `0x19/0x05` (58 válidos en 60 s). R1 (21/12): una ventana de 5 min recibió RR solo 3 min 21 s (12:56:18 a 12:59:39) y después nada hasta el cierre: la pulsera corta sola la medición, sin avisar (los `0x19/0x01` son las respuestas a abrir y cerrar). 198 RR válidos (SQI 100) y 516 con SQI 0, en paquetes cada ~4 s. R2 (21/12): reabriendo cada 3 min, 30 min seguidos con 39–62 RR válidos por minuto, hueco mayor 9 s (en cada reapertura) y batería 55 → 54 % (línea base sin medir). Durante R2 la pulsera pidió el clima (`0x0F/0x04`) 9510 veces (~5 por segundo) | experimental | Huawhoop, fork SAA | — |
| Acelerómetro RAW | R0 (2026-12-21, firmware 5.0.0.167, solo lectura): el servicio DvLite `0x30` declara solo el comando `0x01`, no el `0x02` con el que la Band 9 activa el sensor. No declarado no prueba que no funcione (el `0x19/0x05` y el `0x17/0x08` funcionan sin declararse); A1 (22/12, con OK de Santiago): con `0x30/0x02` ENABLE (sensor 33, rate MID) la pulsera contesta `200 OK` y manda paquetes de 77 B cada 100 ms (10 muestras, 100 Hz) durante ~25 s y corta sola; después rechaza todo comando DvLite en esa conexión, y una conexión nueva da otra ráfaga; el formato es el de Band 9 (cabecera de 17 B: sensor, contador y epoch en ms; int16 LE xyz, escala 0,0023928226 m/s²/LSB): plana sobre la mesa da z 9,68 y \|a\| 9,75 m/s² | experimental | fork SAA (Band 9) | — |
| Giroscopio / magnetómetro RAW | unknown | unknown | sin evidencia | — |
| PPG RAW | unknown | unknown | sin evidencia | — |
| ECG | excluido (maestro §2.2) | excluido | — | — |
| Convivencia con Huawei Health | **no probada, por decisión** (2026-12-20): modo exclusivo, la pulsera solo habla con nuestra app. No se ensaya porque vincularla desde otra app ya la reseteó de fábrica (2026-12-19) y Huawei Health no está instalado | unknown | — | — |

## Mapa de comandos de `band-s1`

Observado el 2026-12-19 en el log de BHS v0.92.10 (`HuaweiState`, después de SupportedCommands), firmware `5.0.0.167(C00M07)`. Es el resultado ya decodificado con la tabla de comandos de BHS (que puede diferir de la de GB upstream); los bitmaps crudos no se guardaron. Servicio → comandos, en hex:

| Servicio | Comandos |
|---|---|
| 01 | 04 07 08 09 0d 0e 11 13 1d 21 29 2a 2b 31 30 35 37 |
| 02 | 01 04 05 06 08 |
| 04 | 01 |
| 07 | 01 03 07 09 0a 0e 13 16 17 18 1d 1e 21 22 23 24 25 28 29 06 1f |
| 08 | 01 03 |
| 09 | 01 0c 0d 0e 0f |
| 0a | 01 09 0a |
| 0b | 01 03 |
| 0c | 01 |
| 0f | 01 03 05 06 07 08 0a 0b 0c |
| 14 | (ninguno) |
| 16 | 01 03 |
| 17 | 01 04 06 07 0b 0c 12 15 17 |
| 18 | 01 02 04 05 06 09 |
| 19 | 01 |
| 1a | 01 03 05 06 |
| 1b | 1a |
| 20 | 09 |
| 25 | 02 0e |
| 27 | 01 0e |
| 2b | 12 |
| 2e | 01 03 |
| 30, 32, 34 | 01 |
| 35 | 03 04 |

Confirmado el 2026-12-20 con nuestra app (botón "Reconectar" del diagnóstico, codec propio de `packages/protocols`): la misma lista, servicio por servicio.

ExpandCapability (33 bytes, crudo, el 2026-12-20): `ff3f014006c0784000a6bc420269820f8782a1150c2dc40a8c410000010c000008`. Bits 143 (sueño por diccionario) y 199 (hora de acostarse): encendidos.

Enlace (LinkParams, el 2026-12-20): protocolo 2, slice 244, MTU 244, `authVersion 1`, `deviceSupportType 4`, `bondState 2`, `encryptMethod 0`. El cifrado es AES-GCM con IV aleatorio de 16 bytes porque `deviceSupportType` es 4 (no por `encryptMethod`, que es 0); la sesión funciona así en cada lectura.

Nota: el servicio 0x19 declara `0x01`, el comando de FC puntual que BHS agrega para la Band 10 (sin probar todavía); `0x19/0x04` de la tabla de GB no aparece.

## Registro de pruebas

Una fila por prueba. Campos obligatorios (maestro §2.4): fecha, unidad, firmware, teléfono/OS, versión de app/herramienta, commit de referencia, estado de pairing, modo (foreground/background), servicio/comando, respuesta, unidad de medida, frecuencia observada, N de muestras, cobertura, timestamps, limitaciones, resultado. Resultados simulados nunca se registran acá.

| Fecha | Unidad | Prueba | Herramienta (versión/commit) | Resultado | Evidencia (redacted) | Limitaciones |
|---|---|---|---|---|---|---|
| 2026-12-19 | `band-s1` | Pairing + inicialización | BHS v0.92.10 (sha256 `d35f1717…`) | autenticada: LinkParams `deviceSupportType` 4, `authVersion` 1, slice/MTU `0xF4`; `authType` 5; PIN + HiChain opCode 1 y 2. **Reset de fábrica no buscado** antes del bind | `packages/protocols/src/huawei/__fixtures__/band10-capture.ts` (log crudo borrado: contenía claves); replay del port `huawei-auth` idéntico byte a byte | firmware `5.0.0.167(C00M07)`, Android 15; foreground |
| 2026-12-19 | `band-s1` | Primera sincronización de lectura | BHS v0.92.10 | protocolo OK; pasos totales 0, sueño/estrés vacíos, sin muestras de FC; diccionarios 500002/500031/500044 responden | log crudo borrado | banda reseteada 2 min antes: no hay datos para comparar |
| 2026-12-19 | `band-s1` | Scan + conexión + LinkParams con nuestro código | `apps/mobile` debug (pantalla de diagnóstico, `HuaweiLink` + módulo `huawei-ble`) | conexión GATT `FE86` OK, MTU negociado 247; LinkParams igual a la captura de BHS (protocolo 2, slice/MTU 244, `authVersion` 1, `deviceSupportType` 4, `bondState` 2, sin `encryptMethod`); desconexión limpia | salida redactada de la pantalla (sin capturas) | BHS cerrada con `force-stop` durante la prueba; sin autenticación, nada escrito en la pulsera |
| 2026-12-19 | `band-s1` | Bind + reconexión + lecturas con nuestro código | `apps/mobile` debug (pantalla de diagnóstico; `authenticate`, `discoverCapabilities`, fitness, `downloadFile`) | reset manual desde el menú; bind HiChain (PIN + opCode 1/2) OK en 10 s con confirmación en la pulsera; reconexión con token OK en 2 s; 26 servicios / 102 comandos; batería 68 %; pasos y registros por minuto en 0; `sequence_data/SLEEP_DETAILS`: init con estado `144001` (¿sin datos?). `bondState` 2 también recién reseteada | salida redactada de la pantalla (sin capturas) | BHS cerrada y desvinculada; solo lecturas tras autenticar; `authToken` en el Keystore |
| 2026-12-19 | `band-s1` | Configuración inicial post-auth (escrituras aprobadas por Santiago) | `apps/mobile` debug (`setupDevice`) | 23:07: hora, cuenta extendida (sin cuenta), ajustes relacionados, acuerdos, capacidades inversas, estado de conexión y de uso → `ok`; fin de configuración (`0x01/0x3E`) enviado sin respuesta, como documenta GB; pasos/minutos siguen en 0 justo después y la pulsera sigue en la pantalla de enlazar. 23:12, misma secuencia con la lectura de información de producto (`0x01/0x07`) al principio, como la cola de GB: 9 pasos aceptados; Santiago confirma que **la pulsera muestra la esfera**; el historial de 24 h pasa de 0 a 5 minutos (sin pasos ni FC todavía). No está aislado si el disparador fue `0x07` o la segunda corrida | log en pantalla, sin identificadores | `supported` (salida de la pantalla de enlazar) |
| 2026-12-19 | `band-s1` | Pasos: lectura vs. pantalla de la pulsera (paso 8, parcial) | `apps/mobile` debug (reconexión; totales `0x07/0x03` y registros por minuto `0x07/0x0A–0x0B`) | 23:20: la pulsera muestra 13 pasos; totales de hoy 13 pasos y 7 de distancia (unidades sin confirmar), calorías 0; registros de 24 h: 13 minutos que suman 13 pasos; 1 fila guardada en la base cifrada. Sin muestras de FC | log en pantalla, sin identificadores | pasos `supported` (muestra chica); FC `unverified` |
| 2026-12-19 | `band-s1` | Activar FC automática (escritura aprobada por Santiago) | `apps/mobile` debug (`enableAutomaticHeartRate`, `0x07/0x17`) | medición manual en la pulsera (68 lpm) no aparece en los registros por minuto; 23:28: comando declarado y aceptado; en la lectura inmediata, 21 minutos sin FC. 23:29: primera muestra, 64 lpm; 23:31: 2 muestras, 64–75 lpm, guardadas en la base. La FC en reposo llega como `0` cuando no está medida | log en pantalla, sin identificadores | `supported` (FC automática); sin comparación simultánea con la pantalla |
| 2026-12-20 | `band-s1` | Pasos y FC: app vs. pantalla de la pulsera (paso 8) | `apps/mobile` ("Actualizar" a las 21:14, lectura y envío) | pasos del día: la pulsera muestra 5.570 y la app y la base tienen 5.570; FC: la pulsera muestra 72 lpm y la última muestra guardada es 72 lpm a las 21:10 (anteriores 84, 59, 71) | lectura de Santiago en la pantalla, consulta a la base local | pasos `supported`; FC histórica `supported` (una muestra) |
| 2026-12-20 | `band-s1` | Calorías y distancia: unidades vs. pantalla de la pulsera | `apps/mobile` (Diagnóstico → Reconectar, solo lectura, 21:21; base local) | pantalla: 208 kcal y 3,27 km. Total del día de la pulsera: 5.384 pasos, 208 cal, 3.274 m. Suma de minutos guardados: 5.570 pasos, 207.909 cal, 3.379 m | lectura de Santiago en la pantalla, registro en vivo, consulta a la base | calorías `supported` (minutos en cal); distancia `unverified` (minutos +3 %); el total de pasos del día no se usa (no coincide) |
| 2026-12-20 | `band-s1` | Activar SpO2 automático (escritura aprobada por Santiago) | `apps/mobile` (Diagnóstico → "SpO2 automático", `enableAutomaticSpo2`, `0x07/0x24`) | 22:05: comando declarado y aceptado; en la lectura inmediata, 18 minutos nuevos sin SpO2 (esperable: la medición es periódica) | registro en vivo, sin identificadores | `experimental` hasta ver muestras |
| 2026-12-20 | `band-s1` | Entrenamientos: cantidad (solo lectura) | `apps/mobile` (Diagnóstico → Reconectar, `workoutCountRequest`, `0x17/0x07`) | 22:12: responde sin error, 0 entrenamientos en los últimos 7 días | registro en vivo | cantidad `supported`; totales sin probar |
| 2026-12-20 | `band-s1` | Entrenamientos: totales (solo lectura) | `apps/mobile` (Diagnóstico → Reconectar, `0x17/0x08`) | 23:02: 1 entrenamiento (#4, tipo 2) 22:41–22:55, duración 797 s, 441 pasos, 41 (cal o kcal), 280 m, FC 76–108. La pulsera no muestra registros para comparar; un intento de ~5 min antes fue descartado por "demasiado corto" | registro en vivo | totales `experimental`: falta comparar con la pantalla de resumen al terminar |
| 2026-12-20 | `band-s1` | Estrés: archivo `rrisqi_data.bin` (solo lectura) | `apps/mobile` (Diagnóstico → Reconectar, `rriFileRequest`, 0x2C tipo 0x10) | 22:16: descarga rechazada, status 144001; sin mediciones de estrés hechas en la pulsera | registro en vivo | `unknown`: repetir después de una medición manual |
| 2026-12-21 | `band-s1` | Estrés: calibración y activación | `apps/mobile` (Diagnóstico → Calibrar estrés: `setupDevice`, `0x19/0x01` tipo 3, 60 s de `0x19/0x05`, cierre tipo 4, `0x20/0x09`) | 00:51: sin `setupDevice` ni acks en la sesión llegaban RR en 0 o status 125002; con ellos, 58 RR válidos, puntaje 25 nivel 1; `0x20/0x09` respondió, emotion `0x37/0x01` sin respuesta | registro en vivo | `experimental`: falta confirmar en la pantalla y que el archivo de estrés se llene |
| 2026-12-21 | `band-s1` | Estrés: archivo `rrisqi_data.bin` tras activar | `apps/mobile` (Diagnóstico → Reconectar) | 09:32: 1104 bytes, versión 3, 16 registros cada ~30 min (algoritmo 8021); últimos: 07:01 15/1, 07:31 24/1, 08:01 26/1, 08:31 33/2, 09:13 47/2 (puntaje/nivel) | registro en vivo | `supported`: Santiago confirmó que los valores coinciden con la pantalla |
| 2026-12-21 | `band-s1` | R0: comandos declarados de RRI y DvLite (solo lectura) | `apps/mobile` (Diagnóstico → Reconectar y leer, detalle de Capacidades) | 12:43, firmware 5.0.0.167, después del reset: `0x19`: `01`; `0x30`: `01`; `0x17`: `01 04 06 07 0b 0c 12 15 17`; 26 servicios, 102 comandos | registro en vivo, sin identificadores | `0x30/0x02` no declarado: A1 sigue `unknown` |
| 2026-12-21 | `band-s1` | R1: RR en vivo 5 min (`0x19` tipo 3, con OK de Santiago, sentado y quieto) | `apps/mobile` (Diagnóstico → Prueba RRI 5 min) | 12:56 a 13:01: RR válidos por minuto 53 64 54 27 0 0; último paquete 12:59:39; batería 55 % antes y después; los dos `0x19/0x01` son las respuestas a abrir y cerrar (`7f` = 100000); la pantalla se apagó al terminar (Santiago) | registro en vivo, sin identificadores | `fail` para RR continuo: la pulsera corta a los ~3,3 min |
| 2026-12-21 | `band-s1` | R2: RR en vivo 30 min reabriendo cada 3 min (con OK de Santiago, sentado y quieto) | `apps/mobile` (Diagnóstico → Prueba RRI 30 min + línea base) | 13:16 a 13:46: 10 aperturas; 1564 RR válidos de 6146; por minuto 39–62 (0 en el último, el cierre); hueco mayor 9 s; batería 55 → 54 %; la pulsera pidió el clima 9510 veces | registro en vivo, sin identificadores | `pass` para RR continuo reabriendo; costo de batería sin medir: la app se cerró durante la línea base y el registro (en memoria) se perdió |
| 2026-12-22 | `band-s1` | RRI 5 min reabriendo a los 3 min, para ver el pedido de clima (con OK de Santiago) | `apps/mobile` (Diagnóstico → Prueba RRI 5 min) | 09:19 a 09:24: 2 aperturas; 252 RR válidos de 1022, por minuto 55 47 61 37 52; hueco mayor 9 s; batería 48 → 48 %. La pulsera pidió el clima (`0x0F/0x04`) 1289 veces con el cuerpo `01:02 02:00`, sin el `7f = 0x186AA` con el que Gadgetbridge manda el clima; nuestra respuesta (`01` = 100000, sin cifrar) es la misma que la de Gadgetbridge | registro en vivo, sin identificadores | RR continuo `pass`; el pedido de clima en bucle sigue sin explicar |
| 2026-12-22 | `band-s1` | RRI 5 min contestando el pedido de clima con el clima (con OK de Santiago) | `apps/mobile` (Diagnóstico → Prueba RRI 5 min, contestando el clima) | 09:47 a 09:52: la pulsera pidió el clima 1 vez, se le mandó (todos los pasos 100000) y no volvió a pedirlo (antes: 1289 pedidos en 5 min). RR por minuto 51 46 0 52 64: un hueco de 63 s, probablemente por el envío del clima en medio de la medición; batería 47 → 47 % | registro en vivo, sin identificadores | `pass`: el pedido se corta contestando con el clima |
| 2026-12-22 | `band-s1` | A1: acelerómetro por DvLite (`0x30/0x02` ENABLE del sensor 33, rate MID; DISABLE al final), con OK de Santiago, pulsera quieta sobre la mesa y girada 90° a los 30 s | `apps/mobile` (Diagnóstico → Prueba de acelerómetro) | 11:01:50 a 11:02:50: 258 paquetes `0x30/0x01`, 2408 muestras xyz, 97,2 Hz según el reloj de la pulsera; la pulsera pidió el permiso `0001` (confirmado). ENABLE respondido `DMSDP/1.0 200 OK`, `OperationResult: 0`; el DISABLE, `7f = 0x186A4`. Las muestras llegaron solo en los primeros ~30 s (después nada hasta el DISABLE). Leídas como `int16` xyz con la escala de Band 9, los tres ejes dan casi lo mismo y suben de 0,5 a 4,8 m/s² en 30 s: el formato de Band 9 no coincide | registro en vivo, sin identificadores | `pass` parcial: el stream existe a ~97 Hz; formato de muestras y corte a los ~30 s sin entender |
| 2026-12-22 | `band-s1` | A1 repetida con los primeros paquetes crudos en el registro, pulsera quieta sobre la mesa | `apps/mobile` (Diagnóstico → Prueba de acelerómetro) | 11:38: 260 paquetes, todos de 77 B; el crudo mostró que el formato de Band 9 coincide (cabecera 17 B + 10 × int16 LE xyz; contador +96 y epoch +100 ms por paquete) y que el error era de la app, que leía 28 valores por paquete en vez de 30. 11:43, con la lectura arreglada y la pulsera fuera de la muñeca: 261 paquetes, 2610 muestras; cada ventana de 10 s da x −1,14, y −0,32, z 9,68 m/s², \|a\| 9,75; último paquete a los 25 s, 0 después del DISABLE | registro en vivo, sin identificadores | `pass` del formato; el stream corta solo a los ~25 s (sin probar reactivarlo) |
| 2026-12-22 | `band-s1` | A1 con reactivación: si pasan 10 s sin muestras, se repite el ENABLE (como SAA), con OK de Santiago, pulsera quieta sobre la mesa | `apps/mobile` (Diagnóstico → Prueba de acelerómetro) | 11:51: 264 paquetes, 2640 muestras, \|a\| 9,74 m/s²; último paquete a los 25 s. ENABLE repetido a los 36, 46 y 56 s: los tres respondidos `7f = 0x186A4` (igual que el DISABLE) y sin muestras nuevas; 0 después del DISABLE | registro en vivo, sin identificadores | `fail`: repetir el ENABLE no reabre el stream; falta probar DISABLE y después ENABLE |
| 2026-12-22 | `band-s1` | A1 con DISABLE y ENABLE (500 ms entre ambos) cuando pasan 10 s sin muestras, con OK de Santiago, pulsera quieta sobre la mesa | `apps/mobile` (Diagnóstico → Prueba de acelerómetro) | 12:05: 260 paquetes, 2600 muestras, \|a\| 9,75 m/s²; último paquete a los 25 s. Ciclos a los 36, 47 y 57 s: los 6 comandos y el DISABLE final respondidos `7f = 0x186A4`, sin muestras nuevas. Solo el primer ENABLE de cada conexión recibe `200 OK`. El pedido es idéntico byte a byte al de SAA (que en Band 9 solo repite el ENABLE) | registro en vivo, sin identificadores | `fail`: tras el corte la pulsera rechaza todo comando DvLite en la misma conexión; sin probar si una conexión nueva lo reabre |
| 2026-12-22 | `band-s1` | A1 reconectando: 4 rondas de conectar, ENABLE, 20 s, DISABLE (antes del corte), 5 s y desconectar, con OK de Santiago, pulsera quieta sobre la mesa | `apps/mobile` (Diagnóstico → Acelerómetro reconectando) | 12:13 a 12:15: 4 de 4 rondas con datos (213, 212, 212, 212 paquetes; \|a\| 9,75 m/s²); huecos entre ráfagas según el reloj de la pulsera 9,5, 9,1 y 9,3 s (incluyen los 5 s de espera después del DISABLE y la reconexión). El DISABLE enviado a los 20 s, antes del corte, recibió `DMSDP/1.0 200 OK` (`CSeq: 2`) | registro en vivo, sin identificadores | `pass`: cada conexión nueva da otra ráfaga; sin probar DISABLE + ENABLE antes del corte en la misma conexión |
| 2026-12-21 | `band-s1` | Clima: primer envío | `apps/mobile` (Diagnóstico → Enviar clima ahora, `sendWeather`) | 09:53: start/unit/support/extended-support/sun-moon-support/current/forecast con 100000; Santiago confirmó que la pulsera muestra lo mismo que Open-Meteo (30 °C, máx. 37 / mín. 22, 3 días, sol 06:08–20:21) | registro en vivo | `supported` |
