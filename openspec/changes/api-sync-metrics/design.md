## Decisiones

- **Bloqueo de la fila de la pulsera** (`FOR NO KEY UPDATE`) al empezar la transacción: verifica el dueño y pone en fila los lotes de una misma pulsera. Sin él, dos lotes superpuestos en distinto orden pueden trabarse entre sí o comparar revisiones viejas. Pulseras distintas no se esperan.
- **El hash del lote lo calcula el servidor** sobre la forma canónica. Mismo id y mismo hash: ACK original. Mismo id y otro hash: 409.
- **Misma revisión con otro contenido: 409** y se revierte el lote entero. `receivedAt` no cuenta como contenido. Elegir uno de los dos ocultaría un error del teléfono.
- **Minutos en una sola sentencia** (`jsonb_to_recordset`); noches de a una, porque hay que reemplazar sus etapas.
- **404 igual para lo ajeno y lo inexistente** en lotes y métricas: no revela qué ids existen.
- **`source` obligatorio en la lectura**: lo simulado y lo medido nunca quedan en una misma serie.
- **Límite de 512 KiB en el parser**, igual al del contrato; pasado eso, 413 y el outbox parte el lote.
