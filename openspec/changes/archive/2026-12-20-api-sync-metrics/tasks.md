## 1. Contrato y base

- [x] 1.1 `0002_sync_metrics.sql`
- [x] 1.2 Contrato de series; registros repetidos y valores fuera de rango rechazados

## 2. API y outbox

- [x] 2.1 Ingesta y consulta de lotes
- [x] 2.2 Serie por minuto
- [x] 2.3 404 por pulsera no registrada bloquea el lote

## 3. Verificación

- [x] 3.1 `pnpm test:integration` contra PostgreSQL real (22/22): repetición, paralelo, conflictos, rollback, acceso cruzado, 413, ausente distinto de 0, paginado
- [x] 3.2 Outbox real contra la API real: pulsera sin registrar, respuesta perdida y corrección
- [x] 3.3 Migración aplicada en la base de desarrollo y API levantada: registro, lote, repetición y serie
- [x] 3.4 `pnpm -r typecheck` y `pnpm test` en verde (142/142)
- [x] 3.5 ADR 0006 y `docs/PROGRESS.md`
