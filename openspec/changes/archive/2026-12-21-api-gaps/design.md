## Context

Maestro §9.2 (endpoints), §8.3 (429 con `Retry-After`) y §12 (rate limiting por identidad, ownership en cada acceso). Las tablas actuales (`0001`, `0002`) alcanzan para todo menos el `nickname` del PATCH, que suma la migración `0006`.

## Decisiones

- **Ownership**: el actor sale del token; cada consulta filtra por `user_id`. Lo ajeno y lo inexistente responden el mismo 404 (`DEVICE_NOT_FOUND`, `SLEEP_SESSION_NOT_FOUND`), igual que el resto de la API.
- **Estado de sincronización**: se arma solo con `devices`, `sync_batches`, `minute_metrics` y `sleep_sessions`; no hay tabla `device_sync_state` y no hace falta. Dice lo que recibió el servidor, nunca el estado del enlace BLE (§9.2: "no falsear estado BLE"). Las fechas por fuente separan simulado de medido. Un dispositivo sin lotes tiene `batches: 0` (es un conteo real) y no tiene `lastBatch` ni fuentes.
- **Último minuto / última noche**: por fuente, con `max()` sobre los índices existentes (`(device_id, bucket_start, source)` y `(device_id, source, start_at)`), un `LATERAL` por fuente del contrato.
- **Noche por id**: reutiliza las columnas y la agregación de etapas de la lista (`NIGHT`), en una sola sentencia.
- **Límite de lotes**: ventana fija de un minuto por usuario en memoria del proceso, 120 por defecto (`SYNC_BATCHES_PER_MINUTE`). Una semana de atraso son unos 25 lotes, así que no frena una recuperación. Cuenta también los reenvíos. Se reutiliza `TooManyAttemptsError` (429 + `Retry-After`), que el filtro ya mapea. Techo marcado con `ponytail:`: es por instancia y se pierde al reiniciar; en AWS pasa a throttling de API Gateway o a una fila en la base.
- **PATCH**: solo `nickname`, de 1 a 40 caracteres sin controles y recortado; `null` lo borra, nunca `''` (un `CHECK` en la base lo respalda). Otro campo en el cuerpo da 400. La pulsera de otro usuario da el mismo 404.

## Riesgos

- `count(*)` de `sync_batches` por dispositivo recorre los lotes del usuario (PK `(user_id, batch_id)`): unos 4.400 por año y teléfono, aceptable para dos personas.
