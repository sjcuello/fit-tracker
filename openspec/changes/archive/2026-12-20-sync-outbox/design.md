## Decisiones

Formato, estados y desvíos del maestro: `docs/adr/0006-contrato-de-sincronizacion-y-outbox.md`.

- **Columna `queued_revision` en vez de tabla lote–registro**: el lote ya contiene identidad y revisión de cada registro; al confirmar se leen de ahí.
- **Validar antes de encolar**: con el mismo esquema que usará la API, un dato inválido se aísla en el teléfono y no hace rechazar un lote de 500.
- **Un ACK tardío vale siempre; un fallo tardío no**: confirmar no depende del estado del lote, registrar un fallo exige que siga `in_flight`.
