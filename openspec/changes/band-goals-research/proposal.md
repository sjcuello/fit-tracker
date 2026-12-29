# band-goals-research

Investigación de escritorio (sin tocar la pulsera, el teléfono ni adb). Fase 2/3 del maestro (sincronización de configuración con la Band 10).

## Why

Santiago quiere saber si la app puede **leer** y **fijar** desde el teléfono los objetivos de actividad de la Band 10 (pasos, calorías, minutos de ejercicio, horas de pie). Hoy no hay nada sobre objetivos en `packages/protocols` ni en `docs/DEVICE_CAPABILITIES.md` / `docs/REUSE_MATRIX.md`.

## Hallazgos

Fuente: Gadgetbridge en `.research/gadgetbridge` (commit `b7bbf2c3b`, 2026-12-19), AGPLv3. Rutas relativas a `app/src/main/java/nodomain/freeyourgadget/gadgetbridge/`.

### Dos caminos en Gadgetbridge

GB elige el camino según la pulsera (`service/devices/huawei/HuaweiSupportProvider.java`, `setStepsGoal`/`setCaloriesBurntGoal`/`setFatBurnTime`/`setStandingTime`):

1. **"Tres anillos" por DataSync** (equipos nuevos) si `supportsThreeCircle()` (ExpandCapability bit **154**) o `supportsThreeCircleLite()` (bit **156**), en `devices/huawei/HuaweiState.java`.
2. **Legado `MotionGoal`** si no: servicio FitnessData `0x07`, comando `0x01` (`devices/huawei/packets/FitnessData.java`, `service/devices/huawei/requests/SendFitnessGoalRequest.java`), gateado por `supportsCommandForService(0x07, 0x01)`.

**La Band 10 cae en el camino 1**: en el ExpandCapability crudo guardado en `DEVICE_CAPABILITIES.md` (2026-12-20) los bits 154 y 156 están encendidos (byte 19 = `0x15`), y también el 83 (comandos de configuración DataSync, ya usado por `stress-calibration.ts`). Además declara `0x07/0x01`, así que el legado también está anunciado; GB no lo usa cuando hay tres anillos.

### Camino 1: DataSync config (`0x37/0x01`)

`service/devices/huawei/datasync/HuaweiDataSyncGoals.java`, empaquetado en `devices/huawei/packets/DataSync.java` (el mismo formato que ya portamos en `emotionRequest`, `packages/protocols/src/huawei/stress-calibration.ts`):

- Paquetes: origen `hw.sport.config`, destino `in.huawei.motion`.
- Elemento: `0x05` configId (u32), `0x06` configAction (`1` = set), `0x07` datos = TLV `{0x01: hora unix en s (u32), 0x02: valor (u32)}`.

| Objetivo | configId | Unidad del valor |
|---|---|---|
| Pasos | 900200006 | pasos |
| Calorías | 900200007 | **cal** (GB multiplica kcal × 1000) |
| Ejercicio ("fat burn"/minutos activos) | 900200008 | minutos |
| De pie | 900200009 | horas |
| Recordatorio de pararse | 900200004 | 0/1 |
| Recordatorio de progreso | 900200010 | 0/1 |
| Aviso de objetivo cumplido | 900200011 | 0/1 |

**Lectura**: GB no tiene un GET para objetivos. Solo escucha: `onConfigCommand` parsea los configs que la pulsera **empuja** al teléfono (p. ej. al cambiar el objetivo en la pulsera) y guarda el valor de `0x02`. DataSync sí define una acción de consulta (`configAction = 2`, `HuaweiDataSyncSleepApnea.java`, `QUERY_DATA = {0x01: true}`), pero GB nunca la usa con los configIds de objetivos: que la Band 10 responda una consulta de objetivos es **hipótesis**.

### Camino 2: `MotionGoal` legado (`0x07/0x01`), solo referencia

TLV `0x81{0x82{0x03 goalType, 0x04 frameType, 0x05 pasos u32, 0x06 calorías, 0x07 distancia, 0x08 duración u16}}`. Solo escritura, sin respuesta con datos; GB manda pasos y deja calorías/duración en 0 ("hardcoded values till interface for goal"). No se recomienda para la Band 10.

### Relacionados (no son objetivos)

`ActivityReminder` `0x07/0x07` (aviso de sedentarismo: switch, intervalo, horario, ciclo), declarado por la Band 10. Solo escritura.

## Desconocido hasta probar en la Band 10

| Qué | Estado |
|---|---|
| Que la pulsera empuje `0x37/0x01` con los objetivos al conectar o al cambiarlos en la pulsera | `unknown` / `blocked/unverified` |
| Que una consulta `configAction = 2` sobre 900200006–9 devuelva el valor | `unknown` (sin respaldo en GB) |
| Que el set por DataSync cambie el objetivo visible en la pulsera | `unknown`, requiere escritura autorizada |
| Unidad real de calorías (cal vs kcal) en la Band 10 | `unknown` |
| Que el objetivo de "ejercicio" sea minutos de ejercicio/actividad intensa y el de pie sea horas | `unknown` |
| Que la app Huawei Health (si se usa en paralelo) pise los valores | `unknown` |

## Plan propuesto

1. **Sondeo pasivo (solo lectura)**: con la conexión sostenida existente, registrar cualquier `0x37/0x01` entrante con paquete `in.huawei.motion` mientras Santiago cambia un objetivo **desde la pulsera**. No envía nada.
2. **Consulta (requiere OK de Santiago)**: enviar `configAction = 2` para 900200006. Aunque es una consulta, es un comando DataSync no probado; se trata como escritura por precaución (un comando no anunciado ya rompió la sesión una vez).
3. **Set (requiere autorización explícita de Santiago)**: fijar solo el objetivo de pasos a un valor reconocible, comparar con la pantalla de la pulsera y revertirlo al valor original.
4. Si 1–3 pasan: portar el codec a `packages/protocols` (reutilizando el empaquetado DataSync de `stress-calibration.ts`), registrar en `REUSE_MATRIX.md` y `DEVICE_CAPABILITIES.md`, y recién ahí un change de UI.

## Riesgos

- Escribir un valor inválido (p. ej. calorías sin × 1000) puede dejar un objetivo absurdo en la pulsera; mitigación: anotar el valor original antes y probar un solo objetivo.
- Comandos DataSync no probados en esta pulsera pueden devolver error o cortar la sesión.
- Sin un GET confirmado, la app no puede saber el objetivo actual: mostrar "desconocido" (ausente ≠ 0), nunca un default inventado.
- Huawei Health y nuestra app compitiendo por el mismo valor.
- Licencia: el port de GB es AGPLv3, igual que el resto del codec ya portado.
