# Progreso

Estado de cada fase del maestro (§15) y su gate. Se actualiza al cerrar cada tarea o change.

| Fase | Estado | Gate |
|---|---|---|
| 0 — Spike de hardware y validación de arquitectura | **en curso** (quedan pruebas físicas: sueño, convivencia, iPhone) | lectura real autenticada con nuestra unidad: **cumplido** (2026-12-19) |
| 1 — Fundaciones locales + vertical slice sintético | **en curso** (contrato, SQLite, outbox y API con dispositivos, ingesta y series por minuto; simulador y web con vista diaria; todo en Compose; datos simulados en la app; falta el transporte HTTP de la app, que es de la Fase 2) | — |
| 2 — Android real | pendiente | — |
| 3 — iOS real | pendiente | — |
| 4 — Métricas y UX diaria | pendiente | — |
| 5 — AWS | pendiente (requiere autorización) | — |
| 6 — Señales crudas y algoritmos extendidos | pendiente | — |

## Fase 0

### Hecho (2026-12-19)

- Configuración de agente y OpenSpec (`CLAUDE.md`, `AGENTS.md`, `docs/constitution.md`, `openspec/`, skills).
- Raíz del monorepo: `package.json` (OpenSpec 1.12.0) + `pnpm-workspace.yaml` (ADR 0002).
- Referencias clonadas y fijadas en `.research/` (`third-party.md`); investigación en `docs/research/2026-12-19-*.md`.
- `REUSE_MATRIX.md`, `DEVICE_CAPABILITIES.md` (todo `unknown`), ADR 0001 y 0002.
- Codec Huawei portado a `packages/protocols` (change OpenSpec `huawei-codec`): framing, slices, CRC, TLV/VarInt, cifrado CBC/GCM y reensamblado. `pnpm test`: 46/46 en verde, `pnpm typecheck` limpio. **No prueba nada sobre nuestra unidad**: AES-GCM (lo que usa la Band 10 según Huawhoop) solo verificado por ida y vuelta.
- Autenticación portada a `packages/protocols` (change OpenSpec `huawei-auth`): LinkParams, SecurityNegotiation, PinCode y HiChain clásico (opCode 1 emparejar, opCode 2 reconectar) detrás de un puerto `AuthExchange`. `pnpm test`: 64/64 en verde, `pnpm typecheck` limpio. LinkParams verificado contra vectores de GB; HiChain verificado contra la Band 10 real (2026-12-19): replay local de la sesión de BHS, 10 tramas byte a byte idénticas y misma clave de sesión; la banda termina el JSON en NUL (corregido). 67/67 tests. La cuenta Huawei no participa del handshake (GB la envía después, `SendAccountRequest`).
- Script de scan BLE pasivo: `tools/ble-diagnostic/scan.py` (`uv run`, salida redacted: sin direcciones y con el sufijo del nombre enmascarado).

### Inventario de la Mac (hechos)

| Elemento | Estado |
|---|---|
| Hardware / OS | Apple M3 Pro (arm64), macOS 27.0.1 |
| Bluetooth | encendido, chipset BCM_4388, GATT soportado |
| Node / pnpm / corepack | 24.11.1 / 11.22.0 / 0.34.7 |
| Python / uv | 3.11.0 (pyenv) / 0.13.12; `bleak` no instalado |
| Xcode | 27.3, `xcode-select` ok; **sin runtimes de simulador iOS instalados**; **sin CocoaPods**; Ruby del sistema 2.6.10 |
| Android | SDK con platforms 34/35/36, build-tools 36, NDK, emulator (AVD `relevamientos_api36`); adb 37.0.1; JDK 17 (sdkman). Teléfono conectado por adb (2026-12-19): moto g84 5G, Android 15 |
| Watchman | no instalado |
| Docker | 29.1.5 arm64, Compose v5.0.1, corriendo |
| git / gh | 2.54.0 / 2.106.1 |

### Hallazgos que corrigen o precisan al maestro

- **Soporte de Band 10 en GB**: la web oficial la lista como *"Unknown support"*, experimental y poco probada (agregada por el issue #6027, commit `f42eb0181`), no como "mayormente soportada / PR #4670".
- **GATT**: `FE01`/`FE02` bajo el servicio `FE86` (confirmado en código GB y por Huawhoop).
- **GB upstream apaga TruSleep y la respiración nocturna en cada conexión** (`S/HuaweiSupportProvider.java:1091`). Usarlo tal cual pierde los datos de sueño de la banda. BHS lo corrige y declara la Band 10 como su dispositivo verificado.
- **GB no tiene streaming de FC en vivo**. BHS agrega FC puntual (0x19/0x01) para Band 10.
- **HRV**: solo el resumen nocturno del diccionario 700013 tiene evidencia real (Huawhoop, 2 noches). El diccionario 500044 falló; el RRI en vivo no tiene artefactos que lo respalden. La "ventana de ~1 min tras reset/reconexión" del maestro §2.2 no aparece en Huawhoop: los ~60 s son la duración de la medición.
- **La clave de cuenta Huawei no evita el reset en Band 10 / 5.0.0.167** (2026-12-19): la banda rechaza el bind HiChain de una app que no es Huawei Health (responde con `com.huawei.health`) y termina restablecida; BHS envía la cuenta recién después de autenticar (`SendExtendedAccountRequest`).
- **No existe un pairing sin escrituras**: GB, BHS y Huawhoop escriben settings al conectar (detalle en `REUSE_MATRIX.md`).
- **Huawhoop no tiene licencia** e incluye una APK decompilada de Huawei: solo se usan sus hallazgos documentados.

### Pendiente — qué hace cada uno

| # | Paso | Quién | Riesgo | Estado |
|---|---|---|---|---|
| 1 | Estado actual de la unidad | Santiago | ninguno | **hecho**: `NOR-B19`, HarmonyOS `5.0.0.167`, vinculada a Huawei Health en Android. Teléfono: motorola moto g84 5G, Android 15 (API 35), parche 2026-12-01 (`getprop` por adb, 2026-12-19). Huawei Health (`com.huawei.health`) estaba instalado; desinstalado el 2026-12-19 antes de vincular con BHS |
| 2 | Exportar historial de Huawei Health | Santiago | ninguno | **no aplica**: no hay historial que conservar |
| 3 | Scan BLE pasivo desde la Mac (sin conectar): confirmar nombre anunciado y que la banda está visible. `uv run tools/ble-diagnostic/scan.py 15` | Santiago lo corre desde Terminal.app (desde la terminal de VS Code macOS no le dio permiso de Bluetooth: CoreBluetooth respondió "turned off" con el Bluetooth encendido) | ninguno (no conecta) | **bloqueado**: falta permiso de Bluetooth |
| 4 | Descubrimiento GATT (conectar sin autenticar, listar servicios y características, desconectar) | Claude + Santiago con la banda cerca | bajo: puede interferir con la sesión de Huawei Health mientras dura | pendiente de autorización |
| 5 | Herramienta de referencia Android | Santiago | — | **decidido: BHS** `v0.92.10` (APK `band-health-sync-0.92.10.apk`, sha256 `d35f1717a232eb0b935b78c8c3b5f498af46c14b047259bd289e948832f00c1e`) |
| 6 | Instalar la herramienta, vincular (PIN en la banda), log de debug activado. Si la banda está vinculada a Huawei Health hace falta el ID de cuenta Huawei de 17 dígitos o un reset de fábrica (el reset **no** se hace sin decisión explícita) | Santiago | medio: el pairing escribe settings (ver `REUSE_MATRIX.md`) y puede desvincular Huawei Health | **hecho, con reset no buscado** (2026-12-19): BHS instalado (sha256 verificado), Huawei Health desinstalado, clave de cuenta cargada. Al primer pairing la banda rechazó el bind (seguía ligada a `com.huawei.health`) y pidió restablecer; el usuario lo rechazó, pero **la banda quedó reseteada de fábrica** y BHS hizo un bind nuevo. **La clave de cuenta no evitó el reset en el firmware 5.0.0.167.** Al conectar, BHS escribió ~30 settings (hora, idioma, formato de fecha, perfil/objetivos por defecto, levantar para encender, recordatorio de actividad, notificaciones, acuerdos, cuenta extendida, OTA auto-update = false); TruSleep sin tocar. Batería sin restricciones por adb |
| 7 | Lectura autenticada: modelo/firmware/batería, `deviceSupportType` (modo de auth), bitmap de comandos y expand capabilities. Con eso se llena `DEVICE_CAPABILITIES.md` | Santiago captura el log; Claude lo analiza localmente y lo redacta | bajo | **hecho** (2026-12-19, logcat de BHS analizado localmente y borrado; vectores no secretos en `packages/protocols/src/huawei/__fixtures__/band10-capture.ts`): firmware `5.0.0.167(C00M07)`, producto `Nora-B19FB`, batería 68 %; LinkParams: protocolo 2, slice y MTU `0xF4`, `authVersion` 1, `deviceSupportType` 4, `bondState` 1 antes del bind y 2 después (pero el 2026-12-19 dio 2 también con la pulsera recién reseteada en la pantalla de emparejar: no sirve para saber si está vinculada), sin `encryptMethod`; SecurityNegotiation `authType` 5 (HiChain3); auth = PIN + HiChain opCode 1 y 2, como el port `huawei-auth`. Bitmap de servicios/comandos y expand capability leídos |
| 8 | Historial FC/pasos de una ventana de 15–30 min, comparado con la pantalla de la banda | Santiago + Claude | bajo | **parcial** (2026-12-19): la sincronización de lectura corre de punta a punta (pasos 0x07, totales, archivos de sueño/estrés, diccionarios P2P 500002/500031/500044 responden), pero la banda llevaba 2 min reseteada: pasos totales 0, sueño y estrés vacíos, sin muestras de FC. FC/pasos **blocked/unverified** hasta tener datos (repetir tras 15–30 min de uso, comparando con la pantalla) |
| 9 | iPhone (cuenta Apple, prueba mínima, simulador, CocoaPods) | Santiago | ninguno | **diferido** (ADR 0003: Android primero) |
| 10 | Ensayo de convivencia con Huawei Health (maestro §5.2), escenarios A–D | Santiago | medio | pendiente, después de 7 |
| 11 | Aprobar ADR 0001 | Santiago | — | **aprobado** |

- Descubrimiento de capacidades portado (change OpenSpec `huawei-capabilities`): servicios, comandos por servicio en lotes, capacidades extendidas, ProductInfo y batería, solo lecturas. Verificado con los vectores de `TestDeviceConfig` de GB; 79/79 tests. Los bitmaps crudos de la Band 10 no están capturados (sí el mapa resultante, en `DEVICE_CAPABILITIES.md`).
- Parsers de pasos y FC histórica portados (change OpenSpec `huawei-steps-heart-rate`): registros por minuto de `0x07/0x0A–0x0B` (pasos, calorías, distancia, FC, SpO2, FC en reposo) y totales del día. Verificados con los vectores de `TestFitnessData` de GB; 89/89 tests. Valores sin signo (GB lee la FC con signo: > 127 queda negativa). Sin muestras propias todavía.

- Enlace petición/respuesta portable (change OpenSpec `huawei-ble-link`): `HuaweiLink` implementa `AuthExchange` sobre el puerto `BleTransport` (una petición en vuelo, reensamblado, timeout, cifrado tras la autenticación). Probado con un transporte falso; 95/95 tests.

- App móvil creada (ADR 0004): `apps/mobile` con Expo SDK 58 (RN 0.88.2) desde el template `blank-typescript`, development build local, sin EAS. `android/` se genera con `expo prebuild` y no se versiona.

- Adaptador BLE Android (ADR 0004): módulo Expo local `apps/mobile/modules/huawei-ble` en Kotlin (scan, conexión GATT `FE86`, MTU 512, notificaciones `FE02`, escritura con confirmación en `FE01`, una operación GATT a la vez) expuesto como `BleTransport`. Pantalla de diagnóstico en `App.tsx`: escanea, conecta, pide LinkParams y desconecta; muestra la MAC y el nombre BLE enmascarados. **No corre el handshake**: BHS sigue vinculada a la pulsera y un bind HiChain nuevo desde otra app ya provocó un reset (paso 6). Probada con la Band 10 (BHS cerrada con `force-stop`): conecta, negocia MTU 247 y LinkParams coincide con la captura de BHS. Detalle en `DEVICE_CAPABILITIES.md`.

- Cripto nativa (módulo `HuaweiCrypto` en Kotlin sobre JCA, sin dependencias): `AesCipher` (GCM con tag de 128 bits y AAD, CBC con PKCS#7), SHA-256, HMAC-SHA256, HKDF-SHA256 y bytes aleatorios (`SecureRandom`), porque Hermes no tiene WebCrypto. Autoprueba en la pantalla de diagnóstico con vectores RFC 4231/5869 y salidas de WebCrypto: **OK en el moto g84** (también confirma que Hermes tiene `TextDecoder`).

- Decisión de Santiago (2026-12-19): vincular la Band 10 a nuestra app aceptando el reset. Como `authenticate()` aborta si la pulsera sigue vinculada a otra app, el reset se hace a mano desde el menú de la pulsera. La pantalla de diagnóstico ya tiene LinkParams / Vincular / Reconectar; guarda `deviceUuid` y `authToken` cifrados con una clave del Android Keystore (`HuaweiCrypto.secureSet/Get`) y, tras autenticar, solo lee capacidades y batería. Compilada e instalada en el moto g84; Android no tiene bond de sistema con la pulsera.

- Mientras el teléfono está desconectado (2026-12-19): prueba de integración del handshake completo sobre `HuaweiLink` a nivel de tramas BLE, y descarga de archivos por `0x2C` portada (change `huawei-file-download`): init, info, bloques, chunks crudos cifrados y cierre, solo lecturas. Base del sueño y la HRV (`sequence_data/SLEEP_DETAILS`, diccionario 700013, que Huawhoop descarga así en la Band 10). Verificada con una pulsera simulada (no hay vectores upstream); 102/102 tests. El parser TruSleep de GB no calcula etapas (`FIXME`) y el sueño legacy (`0x07/0x0C–0x0D`) es fragmentario en la Band 10 de Huawhoop, así que el camino es el diccionario. (Corregido: decía que la Band 10 no declara el legacy; nuestra consulta de capacidades no pregunta por esos comandos.)

- Parser del resumen de sueño portado (change `huawei-sleep-sequence`): contenedor `sequence_data`, resumen `SLEEP_DETAILS` (39 campos: score, eficiencia, FC, SpO2, respiración, HRV y líneas de base, RDI) y etapas como segmentos. Más estricto que GB donde GB rompe (detalle truncado, registros de etapa de 8 bytes con chequeo `% 4`). Sin vectores ni noche capturada; 111/111 tests. Pendiente de decidir: si hace falta activar TruSleep en la pulsera (escritura) para que registre el detalle; gates de capacidad extendida 143 (sueño por diccionario) y 199 (hora de acostarse).

- **Vínculo con nuestra app (2026-12-19, 22:44)**: Santiago reseteó la pulsera desde su menú y aceptó el emparejamiento; la pantalla de diagnóstico hizo bind HiChain (PIN + opCode 1 y 2) en 10 s y guardó el `authToken` en el Keystore. Reconexión solo con el token (opCode 2) en 2 s. Con la sesión cifrada: 26 servicios y 102 comandos, batería 68 %, totales y registros por minuto en 0 (pulsera recién reseteada). La pulsera declara la capacidad 143, pero la descarga de `sequence_data/SLEEP_DETAILS` responde estado `144001` en el init: probablemente "sin datos" (no hubo noche desde el reset), sin confirmar. BHS quedó desvinculada (no abrirla).

- ADR 0005 (persistencia local) **aceptado** (2026-12-19): `expo-sqlite` 58 (SQLite 3.53.3 propio) con SQL propio y migraciones por `user_version` en `packages/storage`, probado en Node con `node:sqlite`; SQLCipher con clave en el Keystore; `allowBackup=false` para que Android no suba datos de salud a Google Drive. Esquema v1: dispositivos, métricas por minuto, sueño (sesiones y tramos), cursores, outbox y ajustes.

- Persistencia local implementada (change `local-storage`): `packages/storage` (puerto `SqlDatabase`, esquema v1 STRICT, repositorios de minutos, noches y cursores; cursor en la misma transacción que los datos y solo hacia adelante), probado con `node:sqlite`; 116/116 tests. En la app, `expo-sqlite` con SQLCipher y clave de 256 bits en el Keystore; las transacciones van en la conexión con clave porque `withExclusiveTransactionAsync` abre otra sin `PRAGMA key`. **En el moto g84 (22:58)**: tras la reconexión la base se abrió, migró y guardó la pulsera; el archivo empieza con bytes aleatorios (no `SQLite format 3`), sin texto del esquema en `.db` ni en `-wal`, y el paquete instalado no tiene `ALLOW_BACKUP`. Filas de métricas: ninguna, la pulsera sigue en 0 pasos y 0 minutos (`unverified`).

- Configuración inicial post-auth (change `huawei-device-setup`, escrituras aprobadas por Santiago): la pulsera seguía en la pantalla de enlazar después del bind. Portado el tramo de la cola de init de GB que Huawhoop marca como necesario (hora, cuenta extendida vacía, ajustes relacionados, acuerdos, capacidades inversas, fin de configuración `0x01/0x3E`, estado de uso y de conexión), con los gates de GB. **Band 10 (23:07)**: 7 pasos `ok` y `0x3E` enviado, pero la pulsera siguió en la pantalla de enlazar. **23:12**: sumada la lectura de información de producto (`0x01/0x07`) al principio, como la cola de GB; con la segunda corrida la pulsera **muestra la esfera** y el historial de 24 h trae 5 minutos (todavía sin pasos ni FC). No está aislado si el disparador fue `0x07` o repetir la secuencia. Sin perfil de usuario (faltan los valores).

- Paso 8 (parcial, 23:20): la pulsera muestra 13 pasos y nuestra lectura da 13, tanto en los totales del día como en la suma de los registros por minuto; la fila quedó en la base cifrada. Sin muestras de FC todavía; calorías 0 y distancia 7 (unidades sin confirmar, sin perfil de usuario).

- FC automática (change `huawei-automatic-heart-rate`, escritura aprobada por Santiago): una medición manual en la pulsera (68 lpm) no aparece en los registros por minuto. Portado `0x07/0x17`, solo encender, con botón y confirmación; la Band 10 lo declara y lo aceptó (23:28). 23:31: 2 muestras (64–75 lpm) leídas y guardadas. La primera lectura con FC destapó un bug: la FC en reposo no medida llega como `0`, el `CHECK` la rechazaba y revertía todo el lote; ahora el parser deja ausentes los `0` y los valores fuera de rango de FC, FC en reposo y SpO2. 123/123 tests.

- Contrato de sincronización y outbox (ADR 0006 **propuesto**, change `sync-outbox`): `packages/contracts` (`zod`, lote y ACK) y cola durable en `packages/storage`, probada con un servidor simulado (respuesta perdida, corrección en vuelo, sesión vencida, app muerta, 413, registro inválido). Esquema local v2 aplicado en el moto g84 (23:38): 3 minutos, 13 pasos y 2 muestras de FC antes y después, integridad y claves foráneas OK; releer las últimas 24 h de la pulsera no duplicó filas. Corregido: un cambio solo en las etapas de una noche no subía la revisión. No se envía nada: no hay transporte ni servidor. 138/138 tests.

- API local (ADR 0007, change `local-api`): PostgreSQL 17 en Compose, runner de migraciones SQL y `apps/api` (NestJS 12) con health, `/v1/me` y `/v1/devices`, tokens de desarrollo para dos usuarios sintéticos y OpenAPI en `/docs`. Todo en loopback y sin datos reales. 141 tests unitarios y 13 de integración contra PostgreSQL real.

- Ingesta y lectura de métricas (change `api-sync-metrics`): migración `0002`, `POST /v1/sync/batches`, `GET /v1/sync/batches/:id` y `GET /v1/metrics/timeseries`. El lote se guarda entero o no se guarda; repetirlo devuelve el mismo ACK. Probado contra PostgreSQL real con el outbox real (pulsera sin registrar, respuesta perdida, corrección): 700 minutos y una noche, sin duplicados. El sueño se guarda pero todavía no tiene endpoint de lectura. Solo datos sintéticos; el teléfono no está conectado a la API. 142 tests unitarios y 22 de integración.

- Simulador (change `simulator`): `packages/simulator` genera días inventados y reproducibles (pasos, FC, SpO2, FC en reposo, noches con etapas, carreras, huecos, firmware sin HRV) y `pnpm simulate alice` los manda por SQLite → outbox → API local, siempre con fuente `simulator`. Los valores y la frecuencia de muestreo son supuestos: no describen a la Band 10. Pendiente: replay de fixtures, reinicio de pasos y 100 Hz. 148 tests unitarios y 23 de integración.

- Web (ADR 0008, change `web-dashboard`): `apps/web` (React 19 + Vite 8) con login de desarrollo sin contraseña, vista diaria de FC y pasos, huecos visibles, tabla alternativa, teclado y modo oscuro. Recorrida en el navegador con 7 días simulados: totales, mínimos, máximos, promedios y minutos medidos iguales a PostgreSQL; Bob no ve la pulsera de Alice. El recorrido fue manual, no hay E2E automatizado. 153 tests unitarios y 26 de integración.

- Compose (change `compose-stack`, ADR 0007 actualizado): `docker compose up -d --build` levanta PostgreSQL, API y web, con recarga al guardar y puertos solo en `127.0.0.1`. Probado desde cero en un proyecto aparte: migrar, cargar usuarios, simular dos veces sin duplicados (9199 minutos), datos intactos tras `down` y `up`, respaldo y restauración, puertos cerrados desde la IP de la red local. `README.md` con los comandos. 153 tests unitarios y 27 de integración.

- Lint: `pnpm lint` (ESLint con `typescript-eslint` y tipos) en todo el monorepo, sin avisos.

- E2E con datos simulados (2026-12-20, Compose limpio, web recorrida con el MCP de Playwright): SQLite en archivo → outbox → API → PostgreSQL → web, con cada paso del teléfono en un proceso nuevo. Sin red: 6 lotes en espera y la web dice "No hay datos". Respuesta perdida después del commit: el servidor tenía 3 lotes y el teléfono 2; al reabrir reenvió y quedaron 2636 minutos y 2 noches de 2638 registros, 0 duplicados. Totales de la web iguales a los generados en 2 días; una corrección de +1000 pasos se vio al actualizar; Bob recibe 404. El teléfono fue un proceso de Node, no la app. Es un recorrido manual, no queda una suite de navegador: decisión de Santiago, los flujos de uso se prueban con el MCP.

- Datos simulados en la app (change `mobile-simulated-day`): pantalla con hoy y ayer (pasos, FC, noche, horas sin datos, minutos sin enviar), en una base cifrada aparte (`simulator.db`). Verificado en el moto g84 (2026-12-20): ayer da 9432 pasos, FC 56–110 y 1335 minutos, igual que la API con la misma semilla; el archivo de la base real no cambió. Se cargó por Metro sobre la app ya instalada: sin código nativo nuevo no hizo falta reinstalar. No envía nada. 154 tests unitarios y 27 de integración.

Gate de la Fase 1: cumplido con datos sintéticos. ADR 0006 aceptado (2026-12-20).
- Envío desde la app, solo simulado (change `mobile-sync-simulated`): `syncSimulated` abre ella misma `simulator.db`, se niega si hay datos de otra fuente y manda a la API de la Mac por USB (`adb reverse`). Probado en el moto g84 (2026-12-20) con un intermediario que cortaba respuestas: sin conexión, respuesta perdida (Android repitió el pedido solo), respuesta que nunca llega (30 s) y app cerrada a la fuerza con un lote en vuelo. Siempre 1335 minutos y 1 noche en PostgreSQL, sin duplicados. La app instalada ahora incluye su código y abre sin Metro; base real idéntica. 155 tests unitarios y 27 de integración.

- Login con contraseña (ADR 0009, change `password-login`): migración `0003`, cuentas desde la terminal (`pnpm user:create`), sesiones revocables, 5 intentos cada 15 minutos; cookie en la web y token en el Keystore del teléfono. Los datos del teléfono quedan ligados a la primera cuenta que los envía. Recorrido (2026-12-20) con una cuenta de prueba, ya borrada: en la web, contraseña incorrecta, recarga, cierre de sesión sin API, cookie revocada y bloqueo por intentos; en el moto g84, además, sesión vencida, envío de 1335 minutos simulados y rechazo al cambiar de cuenta. Base real idéntica. Solo en la Mac y por USB; **no envía datos reales**. Revisado con `/ponytail-review`: la regla de dueño de los datos pasó a `syncDevice` (`packages/storage`), con pruebas, para que el envío real use la misma. 158 tests unitarios y 41 de integración.

- Envío de datos reales (ADR 0010, change `mobile-sync-real`), **primer envío hecho**: pantalla "Mis datos", envío a mano con confirmación de la cuenta, y rechazo de datos de la pulsera en Alice y Bob, en la app y en la API. En el moto g84 (2026-12-20): copia de la base cifrada en `files/SQLite-before-first-sync`, app instalada encima, Alice rechazada sin tocar la red. Primer envío real (2026-12-20, 01:13): 29 minutos en 1 lote, sin duplicados; minutos, pasos y FC por día iguales en el teléfono y PostgreSQL, y ningún dato de la pulsera en Alice o Bob. Santiago lo vio bien en la web. Revisado con `/ponytail-review`: la pantalla cuenta también las noches sin enviar y avisa si un dato fue rechazado. Sin noches reales todavía. 160 tests unitarios y 42 de integración.

- Lectura con recuperación y botón "Actualizar" (change `band-catch-up`, paso 1 de 3 del segundo plano): lee desde la última vez, hasta 7 días, por tramos de 24 h con su cursor, y después envía. En el moto g84 (2026-12-20): conectó sin escanear y en 12 s leyó 2 minutos nuevos y los envió; repetida, 0 nuevos; sin API, lo leído queda en el teléfono; dos lecturas superpuestas, la segunda se rechaza. 31 minutos en el teléfono y en PostgreSQL. `unverified`: recuperar más de un día con la pulsera real, cuánto guarda la pulsera, y conectar sin escanear después de reiniciar el teléfono. El sueño sigue en `144001`. 167 tests unitarios.

- Investigación de sueño y perfil (2026-12-20, solo lectura, sin tocar la pulsera): `144001` es probablemente "sin datos en la ventana" (así lo trata Huawhoop en otra Band 10), **sin confirmar**: ninguna fuente lo define. TruSleep es `0x07/0x16` con un byte (`01` enciende, `00` apaga). [Huawei](https://consumer.huawei.com/uk/support/content/en-gb15759715) dice, también para la Band 10, que viene encendido y que apagado no hay datos de sueño; no sabemos cómo quedó tras el reset, ni encontramos cómo leerlo. El perfil es `0x07/0x02` (altura, peso, edad, nacimiento, sexo): afecta distancia y calorías, se puede sobrescribir y no encontramos cómo borrarlo. Propuesta, pendiente de decisión de Santiago: una noche sin escribir nada; TruSleep solo si la pulsera lo pide o no registra la noche; el perfil después.

- Sueño en API y web (change `sleep-read`): `GET /v1/sleep/sessions` devuelve las noches de una pulsera con sus etapas, por fecha de despertar, y la vista diaria de la web suma la sección "Sueño" (etapas en el tiempo, total por etapa, puntaje, HRV, FC, SpO2 y respiración). Lo no medido dice "Sin datos", los huecos se ven y cada sesión va por separado. Sin migraciones. Recorrido en el navegador (2026-12-20) con 7 días simulados más siesta, etapa desconocida, noche sin etapas y corrección: valores iguales a PostgreSQL. `unverified`: noches reales, y si la pulsera manda 0 cuando no midió. 171 tests unitarios y 47 de integración.

Antes de estética y funciones, en orden: (1) lectura y envío en segundo plano (hecha la recuperación de lo atrasado; faltan la tarea periódica y la prueba de 24 h midiendo batería); (2) una noche real de punta a punta y la decisión sobre TruSleep; (3) precisión de FC y pasos, y perfil de usuario; (4) HTTPS para usarlo sin cable, y después la nube; (5) la pulsera y el teléfono de Meli.

Próximo (software): tarea periódica en segundo plano (paso 2). Próximo (pulsera): comparar FC en simultáneo con la pantalla y una muestra de pasos más grande (paso 8); perfil de usuario; sueño tras una noche y `144001`. Decidir TruSleep.
