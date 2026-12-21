## Contexto

Fase 6 del maestro (§2.2, §6 "Fase 6", §11 de riesgos): RRI en ventana activa con SQI y acelerómetro crudo (DvLite), detrás de un flag experimental y opt-in. Nada se da por soportado en `band-s1` sin prueba física propia (`docs/DEVICE_CAPABILITIES.md`).

## Investigación (2026-12-21)

Solo lectura de código y documentos. No se tocó el teléfono ni la pulsera. Rutas de la investigación relativas a `.research/`. Abreviaturas como en `docs/REUSE_MATRIX.md`: **SAA** = `gadgetbridge-huawei-saa` (`bbee6dbbc`), `SAA/…` = `app/src/main/java/nodomain/freeyourgadget/gadgetbridge/…`. **GB** = `gadgetbridge` (upstream). **HW** = `huawhoop`.

### 1. RRI e intervalos ópticos con SQI

**Hay una sola ruta de RR latido a latido: la medición de estrés `0x19`.**

- Abrir: `0x19/0x01`, TLV `0x01 = 3`. Cerrar: el mismo comando con `0x01 = 4`. Datos: push `0x19/0x05` con `0x82{0x83{0x04 rri (ms, u16), 0x05 sqi (u8)}…}`. Las fuentes son GB `devices/huawei/packets/HrRriTest.java:25-94` y SAA `devices/huawei/packets/HrRriTest.java` (igual al de GB).
- Los pushes **no traen timestamp**: el tiempo de cada intervalo hay que reconstruirlo con el `receivedAt` del paquete y la suma de los RR. Los intervalos con `sqi = 0` son latidos que la pulsera no pudo medir: SAA los descarta (`SAA/service/devices/huawei/AsynchronousResponse.java:889-903`) y nosotros también (`measureRri`).
- Huawei filtra con SQI 100 y RR entre 400 y 1400 ms para su modelo de estrés (HW `FINDINGS.md:773`). Eso ya está portado en `stress-hrv.ts`.
- El mismo servicio tiene otros tipos que **no** son RRI: `hr_type = 1` abre FC en vivo por `0x19/0x03` (HW `FINDINGS.md:147-153`; BHS abre con 1 y cierra con 2, según `REUSE_MATRIX`).

**Cadencia:**

- SAA en Band 9: "~4 intervalos cada 4 s", es decir unos 1 Hz con un paquete por lote (commit `3a969689e`).
- Nuestra calibración en `band-s1` el 2026-12-21: 58 RR válidos en 60 s (fila del registro en `DEVICE_CAPABILITIES`).
- HW en Band 10, después del reset: 81 RR en 62–65 s, 48 limpios, SQI 100 en 72 (`FINDINGS.md:44`, `:56`). Antes del reset solo recibía FC o el estado `0x0001ec38` (`FINDINGS.md:601`, `AUDIT.md:44`).

En `REUSE_MATRIX` la fila "RRI + SQI" todavía dice "HW: 10 intentos con 0 muestras". Es evidencia vieja: HW mismo lo logró después.

**Continuo (más de 60 s): sin evidencia en Band 10.**

- SAA lo usa toda la noche en Band 9. Abre la medición al empezar y **la vuelve a abrir si pasan 30 s sin datos** (`SAA/service/devices/huawei/HuaweiSupportProvider.java:314-333`, `:373-376`). Eso sugiere que la pulsera puede cerrar la medición sola, pero no está demostrado.
- La sesión **deja la pantalla de medición encendida todo el tiempo**. Por eso SAA lo puso detrás de una preferencia apagada por defecto que avisa "drains the battery" (`res/values/strings.xml:4893`, commit `3a969689e`). SAA no publica un número de consumo para RRI. Su único dato de batería es de la noche con acelerómetro y ráfagas de FC: ~0,6 %/h (commit `dc22e0a86`).

**Archivos de la pulsera: no traen RR crudo.**

- `rrisqi_data.bin` (`0x2C` tipo `0x10`) tiene un registro de 66 bytes por medición automática: inicio, fin, algoritmo 8021, puntaje, nivel y features. No trae la serie de RR (`packages/protocols/src/huawei/stress.ts:29-45`; HW `FINDINGS.md:784`). En `band-s1` ya se lee y es `supported`, con un registro cada ~30 min.
- `sleep_data.bin` (`0x2C` tipo `0x0F`, TruSleep heredado) trae picos de PPG con resolución de 10 ms y su amplitud: cada segundo de noche y cada ~5 min de día. Trae además actividad del acelerómetro por minuto (bytes de intensidad, no `xyz`). Ver GB `devices/huawei/HuaweiTruSleepParser.java:62-104` y el parser de HW en `connect.py:3446-3513`. Podría ser una fuente nocturna de intervalos entre picos, pero:
  - Band 10 usa el sueño por diccionario (bit 143), y HW solo baja el archivo heredado con una variable de fallback (`connect.py:3725-3734`).
  - TruSleep viene apagado por defecto en GB.
  - Ese archivo nunca se pidió en `band-s1`: `FILE_TYPE.sleepData` existe en `file-download.ts:24` pero no se usa.
  
  Queda `unknown`.

**Lo que ya soporta nuestro código:**

- `packages/protocols/src/huawei/stress-calibration.ts:11-105`: `rriTestRequest`, `parseRriData` y `measureRri(link, ms)`. Esta última abre el tipo 3, junta los pushes con SQI distinto de 0 y cierra el tipo 4 en `finally`.
- La sesión necesita `setupDevice` y acks. Sin ellos, el 2026-12-21 llegaban RR en 0 o el estado 125002.
- `capabilities.ts:48` solo pregunta por `0x19` → `[0x01, 0x04]`, y la pulsera declara `0x01`. `0x05` es un push y no se pregunta.
- **Falta todo lo propio de la Fase 6**: ventanas de más de 60 s, persistir la serie con `receivedAt`, cobertura, huecos y batería.

### 2. Acelerómetro RAW y otros sensores crudos

**La única implementación comunitaria es DvLite, del fork SAA.** Es el canal de virtualización de sensores de Wear Engine (DMSDP), servicio `0x30`. Está en `SAA/devices/huawei/packets/DvLiteSensor.java` y `SAA/service/devices/huawei/requests/SendDvLiteSensorControlRequest.java`. GB upstream y BHS no lo tienen.

**Control (`0x30/0x02`, escritura):**

- TLV `0x01 = 00 02` + texto ASCII terminado en `\0` (`DvLiteSensor.java:37-60`):
  ```
  SET_PARAMETER * DMSDP/1.0
  ServiceType: 2048
  DataSessionID: <sensorId>
  CSeq: <seq creciente>
  DataVersion: 2
  Rate: <1|2>
  Content-Type: text/parameters
  Content-Length: <n>

  msdp_trigger_method: ENABLE|DISABLE
  ```
- Va cifrado: es el valor por defecto de `HuaweiPacket`. SAA no espera respuesta (`addToResponse = false`) y solo registra las respuestas de `0x30` que no son `0x01` (`ResponseManager.java:150-153`).
- **Esto es una escritura a la pulsera: necesita el OK de Santiago.**

**Sensores:**

- 33 = acelerómetro y 32 = FC (`DvLiteSensor.java:16-17`).
- Rate 1 = HIGH y 2 = MID. En Band 9, el acelerómetro con MID da ~100 Hz. La FC con MID se rechaza (OperationResult −1) y con HIGH da ~1 Hz en ráfagas (`:20-23`; `HuaweiSupportProvider.java:295-303`).
- No se sabe qué hace HIGH con el acelerómetro: no usarlo.
- **No hay IDs conocidos de giroscopio, magnetómetro ni PPG.** SAA solo registra otros sensores como "DvLite sensor {} data" (`AsynchronousResponse.java:932-934`).

**Datos (`0x30/0x01`, push):**

- TLV `0x01`: `sensorId (1) + contador (8, BE) + epoch ms (8, BE)` y después muestras `int16 LE` `x, y, z`. Unos 10 `xyz` por paquete (`DvLiteSensor.java:63-93`; `AsynchronousResponse.java:949`).
- Escala: 0,0023928226 m/s²/LSB, la que reporta Band 9 (`DvLiteSensor.java:18`). Con eso, 1 g ≈ 4100 LSB.
- La FC por DvLite trae `uptime ms (8) + bpm int32 LE` (`:25-32`).
- Hay una inconsistencia en SAA: `DvLiteLogFilter.java:17` dice "~100 packets/s", pero con 10 muestras por paquete a ~100 Hz serían ~10 paquetes/s. **La frecuencia real hay que medirla** con el contador y el epoch del encabezado.

**Ciclo de vida en SAA:**

- `ENABLE` al empezar y `DISABLE` al terminar (`HuaweiSupportProvider.java:382-424`).
- Un vigilante cada 3 s re-envía `ENABLE` si pasan 10 s sin muestras (`:349-358`). Eso indica que el stream se corta (por ejemplo, al reconectar) y no se reanuda solo en Band 9.
- No chequea capacidad antes de enviar.

**Modelos:**

- Activado por defecto solo en Band 8 y Band 9 (`huaweiband9/HuaweiBand9Coordinator.java:51`, `huaweiband8/HuaweiBand8Coordinator.java:46`).
- `huaweiband10/HuaweiBand10Coordinator.java` no lo activa: solo entra por un ajuste experimental (`HuaweiCoordinator.java:630-635`). El ajuste dice "Only tested on the Huawei Band 9… unknown… how much battery it costs, or how the device reacts" (`strings.xml:4898`; commit `dc22e0a86`).
- **No hay evidencia en Band 10.**

**Lo que se sabe de `band-s1`, ya registrado:**

- La pulsera declara el servicio `0x30` con el comando `0x01` (mapa de comandos de `DEVICE_CAPABILITIES`, `capabilities.ts:20`).
- Nuestra consulta solo pregunta por `0x30` → `[0x01]` (`capabilities.ts:63`), así que **no sabemos si declara `0x02`**, el comando de control.
- Que declare `0x01` es compatible con DvLite, pero no lo prueba.

**Riesgos:**

- **Reacción del firmware:** SAA no reporta resets ni bloqueos en Band 9. En Band 10 no se sabe.
- **Stream huérfano:** si la app muere sin `DISABLE`, no sabemos si la pulsera sigue muestreando a ~100 Hz y gasta batería. SAA solo observa que el stream se corta, no si el sensor se apaga.
- **Batería:** en Band 9, el acelerómetro toda la noche con FC cada ~3 min cuesta ~0,6 %/h. No hay un número del acelerómetro solo.
- **Volumen:** unos 600 B/s de payload, ~52 MB/día por pulsera (maestro: 3,11 GB/mes con 2 pulseras). SAA llegó a 465 MB de log por noche y tuvo que filtrar el log por paquete (`DvLiteLogFilter.java:16-21`). Nosotros no debemos loguear por paquete.
- **Comandos peligrosos:** SAA bloquea en su consola de debug los servicios `0x01, 0x03, 0x08, 0x09, 0x1A, 0x27, 0x28, 0x2A` porque pueden borrar, reflashear o sobrescribir la pulsera (commit `f3cf8ce3b`, `DebugRequest.java`). `0x30` no está en esa lista.
- **Lo que no se hace:** probar `sensorId` adivinados para giroscopio, magnetómetro o PPG. El maestro pide "no adivinar la trama".
- **Firmware:** el que importa es `5.0.0.167(C00M07)`. Cualquier resultado vale para ese firmware.

**PPG RAW (onda):**

- No hay implementación ni evidencia.
- `sleep_data.bin` trae picos y amplitudes ya procesados, no la onda.

### 3. Pruebas físicas mínimas propuestas (para 1.2)

Todas se corren en primer plano, con Santiago mirando la pulsera, la pulsera con más de 50 % de batería y sin otra app conectada. Se registran en `DEVICE_CAPABILITIES` con los campos de §2.4.

La batería se lee con `0x01/0x08`, que es solo lectura y ya está portado (`BATTERY_LEVEL_COMMAND_ID`). Tiene resolución de 1 %, así que cada prueba de batería necesita:

- una ventana de 30 min o más con el stream;
- la misma ventana conectada y sin stream como línea base;
- el mismo teléfono, y la batería del teléfono anotada.

| Prueba | Qué se envía | ¿Escribe? | Qué se observa | Pasa si… |
|---|---|---|---|---|
| **R0** capacidad | consulta de comandos con `0x30` → `[0x01, 0x02]` (y `0x19` → `[0x01, 0x03, 0x04, 0x05]`) | no (`0x01/0x03` es lectura) | bitmap declarado | solo informa. Que no se declare no prueba que no funciona: `0x05` funciona sin declararse |
| **R1** RRI 5 min | `measureRri(link, 300_000)` (tipo 3, cierre 4 en `finally`) | sí, la misma escritura ya hecha en la calibración; el OK es para ventanas más largas | RR válidos por minuto; distribución de SQI; huecos de más de 3 s; si la pulsera corta sola (hora del último push); pantalla encendida y si se apaga al cerrar | el stream dura 5 min sin reabrir y la pantalla se apaga al cerrar |
| **R2** RRI 30 min + batería | igual, 30 min; después 30 min de línea base | sí | % de batería de la pulsera antes y después de cada ventana; cobertura | el delta contra la línea base queda medido (sin umbral fijado de antemano) |
| **A1** acelerómetro 60 s | `0x30/0x02` `ENABLE` del sensor 33, rate 2; `DISABLE` en `finally` | **sí, ruta nueva** | respuesta a `0x30/0x02`; pushes `0x30/0x01`; Hz real (contador y epoch); pulsera quieta sobre la mesa → \|a\| ≈ 9,81 m/s² con la escala de Band 9; girarla 90° → cambia el eje dominante; los pushes paran menos de 5 s después del `DISABLE` | llegan muestras, la escala da ~1 g en reposo y el `DISABLE` corta |
| **A2** acelerómetro desconectado | `ENABLE`, cortar el BLE sin `DISABLE`, reconectar sin `ENABLE` | sí | si vuelven pushes solos; batería de la pulsera 30 min después contra la línea base | define si hace falta un vigilante y si hay riesgo de stream huérfano |
| **A3** acelerómetro 30 min + batería | `ENABLE` 30 min (re-`ENABLE` si pasan 10 s sin muestras, como SAA) y después línea base | sí | % de batería, paquetes perdidos, MB recibidos | el costo queda medido |

Aborta cualquier prueba:

- un reinicio de la pulsera;
- que pierda el enlace o el bind;
- un error repetido de `0x30/0x02`;
- que la pantalla no se apague después de cerrar.

Pasado eso, no se insiste: se registra `failed_on_current_firmware`.

**Sigue `unknown` hasta probar:**

- RRI continuo (más de 60 s): duración máxima, cortes y batería.
- DvLite en Band 10, con su Hz y su escala reales.
- Qué pasa con un stream huérfano.
- Giroscopio, magnetómetro y PPG RAW. Sin un ID conocido no hay prueba propuesta.
- `sleep_data.bin` (`0x0F`): se puede probar como lectura `0x2C`, pero queda fuera de este change salvo que se lo pida.

### Decisiones que salen de la investigación

- **RRI**: reutilizar `measureRri` y agregarle un callback por lote con `receivedAt`, en vez de escribir otra ruta. HRV nocturna sigue viniendo del diccionario 700013. RRI es solo para ventanas activas.
- **Acelerómetro**: portar `DvLiteSensor` de SAA a `packages/protocols` (AGPLv3, igual que el resto del paquete) recién después de que A1 pase. Descartado portarlo antes: sería código sin evidencia de que la Band 10 responde.
- **Lo que no se hace**: no se prueban `sensorId` adivinados, no se usa rate HIGH para el acelerómetro y no se corre nada de esto de noche ni en segundo plano hasta tener A2 y A3.
