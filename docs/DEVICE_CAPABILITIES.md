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
| FC histórica | blocked/unverified (sin datos tras el reset) | unknown | Gadgetbridge, Band Health Sync | — |
| Pasos / actividad / calorías | protocolo responde; valores unverified (0 pasos tras el reset) | unknown | Gadgetbridge | — |
| Sueño (sesión + etapas) | protocolo responde; archivo vacío | unknown | Gadgetbridge, Huawhoop | — |
| HRV nocturna (`avgHrv`) | unknown | unknown | Huawhoop | — |
| SpO2 histórica | unknown | unknown | Gadgetbridge, Huawhoop | — |
| Respiración nocturna | unknown | unknown | Huawhoop | — |
| Estrés | protocolo responde; archivo vacío | unknown | Gadgetbridge, Huawhoop | — |
| Workouts | unknown | unknown | Gadgetbridge | — |
| RRI / intervalos ópticos + SQI | unknown | unknown | Huawhoop, fork SAA | — |
| Acelerómetro RAW | unknown | unknown | fork SAA (Band 9) | — |
| Giroscopio / magnetómetro RAW | unknown | unknown | sin evidencia | — |
| PPG RAW | unknown | unknown | sin evidencia | — |
| ECG | excluido (maestro §2.2) | excluido | — | — |
| Convivencia con Huawei Health | unknown | unknown | — | — |

## Registro de pruebas

Una fila por prueba. Campos obligatorios (maestro §2.4): fecha, unidad, firmware, teléfono/OS, versión de app/herramienta, commit de referencia, estado de pairing, modo (foreground/background), servicio/comando, respuesta, unidad de medida, frecuencia observada, N de muestras, cobertura, timestamps, limitaciones, resultado. Resultados simulados nunca se registran acá.

| Fecha | Unidad | Prueba | Herramienta (versión/commit) | Resultado | Evidencia (redacted) | Limitaciones |
|---|---|---|---|---|---|---|
| 2026-12-19 | `band-s1` | Pairing + inicialización | BHS v0.92.10 (sha256 `d35f1717…`) | autenticada: LinkParams `deviceSupportType` 4, `authVersion` 1, slice/MTU `0xF4`; `authType` 5; PIN + HiChain opCode 1 y 2. **Reset de fábrica no buscado** antes del bind | logcat local `.research/captures/2026-12-19-bhs-logcat.txt` (no versionado; contiene claves) | firmware `5.0.0.167(C00M07)`, Android 15; foreground |
| 2026-12-19 | `band-s1` | Primera sincronización de lectura | BHS v0.92.10 | protocolo OK; pasos totales 0, sueño/estrés vacíos, sin muestras de FC; diccionarios 500002/500031/500044 responden | mismo logcat | banda reseteada 2 min antes: no hay datos para comparar |
