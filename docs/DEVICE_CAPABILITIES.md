# Capacidades del dispositivo — Huawei Band 10

Resultados de **pruebas propias** con nuestra unidad (maestro §2.4). La evidencia comunitaria va en `REUSE_MATRIX.md`, no acá: una capacidad solo pasa a `supported` con muestras propias verificables.

Estados: `unknown` · `supported` · `unsupported` · `experimental` · `failed_on_current_firmware` · `not_tested_on_platform`.

## Unidades

IDs pseudonimizados. Nunca MAC, número de serie, ID de cuenta Huawei ni claves en el repo: MAC, serie y nombre BLE completo de cada unidad viven en `.env.local` (gitignoreado).

> Huawhoop probó otra variante y otro firmware (`Nora-B29FB`, `5.0.0.157(SP2C00M04)`): su evidencia no se transfiere automáticamente a `NOR-B19` / `5.0.0.167`.

| ID | Dueño | Modelo comercial | Nombre BLE | Firmware | Teléfono / OS | Huawei Health | Pairing actual | Comprada |
|---|---|---|---|---|---|---|---|---|
| `band-s1` | Santiago | Huawei Band 10, modelo `NOR-B19` | `HUAWEI Band 10-***` (sufijo = últimos dígitos de la MAC; valores reales en `.env.local`) | HarmonyOS `5.0.0.167` | Android (modelo y versión pendientes) | instalada y vinculada (2026-12-19) | Huawei Health | sí |
| `band-m1` | Meli | Huawei Band 10 | — | — | iPhone (modelo/iOS pendiente) | — | — | no (no se presupone) |

## Matriz de capacidades

| Capacidad | Android | iOS | Fuente comunitaria (ver REUSE_MATRIX) | Última prueba |
|---|---|---|---|---|
| Scan / advertising | unknown | unknown | Gadgetbridge, Huawhoop | — |
| Descubrimiento GATT (fe01/fe02) | unknown | unknown | Gadgetbridge, Huawhoop | — |
| Pairing / autenticación | unknown | unknown | Gadgetbridge | — |
| Reconexión sin re-pair | unknown | unknown | Gadgetbridge | — |
| Modelo, firmware, batería | unknown | unknown | Gadgetbridge | — |
| FC en vivo (BPM) | unknown | unknown | Gadgetbridge, Huawhoop | — |
| FC histórica | unknown | unknown | Gadgetbridge, Band Health Sync | — |
| Pasos / actividad / calorías | unknown | unknown | Gadgetbridge | — |
| Sueño (sesión + etapas) | unknown | unknown | Gadgetbridge, Huawhoop | — |
| HRV nocturna (`avgHrv`) | unknown | unknown | Huawhoop | — |
| SpO2 histórica | unknown | unknown | Gadgetbridge, Huawhoop | — |
| Respiración nocturna | unknown | unknown | Huawhoop | — |
| Estrés | unknown | unknown | Gadgetbridge, Huawhoop | — |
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
| — | — | — | — | — | — | — |
