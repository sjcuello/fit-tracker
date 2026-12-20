# Progreso

Estado de cada fase del maestro (§15) y su gate. Se actualiza al cerrar cada tarea o change.

| Fase | Estado | Gate |
|---|---|---|
| 0 — Spike de hardware y validación de arquitectura | **en curso** (investigación hecha; pruebas físicas pendientes) | lectura real autenticada con nuestra unidad: pendiente |
| 1 — Fundaciones locales + vertical slice sintético | pendiente (raíz del monorepo creada) | — |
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
- Autenticación portada a `packages/protocols` (change OpenSpec `huawei-auth`): LinkParams, SecurityNegotiation, PinCode y HiChain clásico (opCode 1 emparejar, opCode 2 reconectar) detrás de un puerto `AuthExchange`. `pnpm test`: 64/64 en verde, `pnpm typecheck` limpio. LinkParams verificado contra vectores de GB; **HiChain solo contra un simulador escrito desde el mismo código**: compatibilidad de cable `unverified` hasta una captura propia. La cuenta Huawei no participa del handshake (GB la envía después, `SendAccountRequest`).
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
| 7 | Lectura autenticada: modelo/firmware/batería, `deviceSupportType` (modo de auth), bitmap de comandos y expand capabilities. Con eso se llena `DEVICE_CAPABILITIES.md` | Santiago captura el log; Claude lo analiza localmente y lo redacta | bajo | **hecho** (2026-12-19, logcat de BHS en `.research/captures/`, sin versionar): firmware `5.0.0.167(C00M07)`, producto `Nora-B19FB`, batería 68 %; LinkParams: protocolo 2, slice y MTU `0xF4`, `authVersion` 1, `deviceSupportType` 4, `bondState` 1, sin `encryptMethod`; SecurityNegotiation `authType` 5 (HiChain3); auth = PIN + HiChain opCode 1 y 2, como el port `huawei-auth`. Bitmap de servicios/comandos y expand capability leídos |
| 8 | Historial FC/pasos de una ventana de 15–30 min, comparado con la pantalla de la banda | Santiago + Claude | bajo | **parcial** (2026-12-19): la sincronización de lectura corre de punta a punta (pasos 0x07, totales, archivos de sueño/estrés, diccionarios P2P 500002/500031/500044 responden), pero la banda llevaba 2 min reseteada: pasos totales 0, sueño y estrés vacíos, sin muestras de FC. FC/pasos **blocked/unverified** hasta tener datos (repetir tras 15–30 min de uso, comparando con la pantalla) |
| 9 | iPhone (cuenta Apple, prueba mínima, simulador, CocoaPods) | Santiago | ninguno | **diferido** (ADR 0003: Android primero) |
| 10 | Ensayo de convivencia con Huawei Health (maestro §5.2), escenarios A–D | Santiago | medio | pendiente, después de 7 |
| 11 | Aprobar ADR 0001 | Santiago | — | **aprobado** |

Próximo trabajo sin hardware: descubrimiento de capacidades (`0x01/0x02`, `0x01/0x03`, `0x01/0x37`) con vectores de GB. Eso tampoco prueba nada sobre nuestra unidad.
