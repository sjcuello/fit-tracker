# ADR 0006 — Contrato de sincronización y outbox

- **Estado**: propuesto (2026-12-19). El plan está aprobado por Santiago; falta su revisión de los ajustes al maestro.
- **Contexto**: el maestro (§8) pide subir lo medido por lotes inmutables, idempotentes y atómicos, sin perder ni duplicar datos ante cortes. ADR 0005 dejó la tabla `outbox_batches` y la revisión por registro; faltaban el formato del lote y el comportamiento.

## Decisión

### Contrato (`packages/contracts`)

- Esquemas `zod` compartidos por la app y la API; los tipos se infieren de ahí. `zod` es la única dependencia. No importa Node, React Native ni TypeORM.
- `POST /v1/sync/batches`: `schemaVersion`, `batchId`, `deviceId`, `generatedAt` y de 1 a 500 `records`, unión discriminada por `type` (`minute_metrics`, `sleep_session`). Máximo 512 KiB sin comprimir.
- Objetos estrictos: un campo desconocido es un error, no un dato que se pierde en silencio. No hay `userId`: el dueño sale del token.
- Ausente = no medido; nunca `0` ni `null`.
- Hash del lote: SHA-256 de `canonicalJson` (claves ordenadas, sin espacios, sin `undefined`). El teléfono guarda y envía exactamente ese texto.

### Ajustes a los ejemplos del maestro (§8.3 es conceptual)

| Maestro | Acá | Motivo |
|---|---|---|
| `recordId` | no va | la identidad ya es dispositivo + tipo + fuente + `startAt`; un id aparte podría contradecirla |
| `endAt` en minutos | no va | siempre es `startAt` + 60 s |
| `heartRate {avg, min, max, count}` | `heartRateBpm` | la Band 10 entrega un valor por minuto, sin cantidad de muestras; inventar min/max/count sería falso |
| `coverageSeconds`, `qualityFlags` | no van | la pulsera no los informa |
| calorías y distancia con unidad | `caloriesRaw`, `distanceRaw` | unidades sin confirmar |

Agregar lo que falte cambia `schemaVersion`.

El resumen completo del sueño (`summary_json`, 39 campos) queda solo en el teléfono; viajan las métricas con columna propia y las etapas.

### Outbox (`packages/storage`)

- `queued_revision` dice qué revisión ya está en un lote y `synced_revision` cuál confirmó el servidor. Un dato corregido durante el envío queda con una revisión sin encolar y va en el lote siguiente.
- Encolar es una transacción: lotes nuevos y marcas juntos. Un registro que no cumple el contrato va a un lote `dead_letter` propio y no frena al resto.
- Un envío se toma con un lease de 5 minutos; si la app muere, otro ciclo reenvía el mismo lote.

| Respuesta | Resultado |
|---|---|
| 200/201 con ACK válido del mismo `batchId` | `acked`, y recién ahí avanza `synced_revision` |
| sin respuesta, 429, 5xx, otro código, o un 200 que no es nuestro ACK | `retryable_error` con el mismo lote; espera exponencial con jitter (30 s a 2 h) o `Retry-After`; corta el ciclo |
| 401 | `blocked` y corta el ciclo; se reanuda con `requeue` después del login |
| 403, 409 | `blocked` |
| 404 con código `DEVICE_NOT_FOUND` | `blocked` (`device_not_registered`); se reanuda con `requeue` después de registrar la pulsera. Otro 404 se reintenta |
| 413 | se reemplaza por dos mitades con ids nuevos (el servidor no guardó nada); con un solo registro, `dead_letter` |
| 400, 422 | `dead_letter` |

- El HTTP queda afuera: `sendBatches` recibe una función `send`. La implementación (URL, token, refresh ante 401, lectura de `Retry-After`) llega con la API.

### Esquema local v2

Ids de dispositivo como UUID, fuente `huawei_history` (nombre del maestro; era `huawei-band`), `queued_revision` y `next_attempt_at`. Conserva los datos de la v1.

## Consecuencias

- La app todavía no encola ni envía nada: no hay servidor ni ningún destino configurado.
- El servidor tiene que hacer upsert por identidad y revisión, en una transacción, y devolver el ACK original ante un lote repetido.
- Los lotes confirmados quedan en el teléfono; su limpieza se decide con la política de retención.
