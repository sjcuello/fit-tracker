## 1. Contrato

- [x] 1.1 Esquemas de lote, registros y ACK; límites
- [x] 1.2 `canonicalJson`
- [x] 1.3 Tests: válidos, rechazos, orden de claves

## 2. Outbox

- [x] 2.1 Migración v2 con test sobre datos de la v1
- [x] 2.2 Encolado, envío, estados, backoff, lease, división por 413
- [x] 2.3 Revisión nueva cuando cambian solo las etapas
- [x] 2.4 Tests con servidor simulado: respuesta perdida, corrección en vuelo, sesión vencida, app muerta, registro inválido

## 3. Cierre

- [x] 3.1 `pnpm -r typecheck` y `pnpm -r test` en verde (138/138); bundle de Metro compila
- [x] 3.2 ADR 0006, `docs/PROGRESS.md`, `CLAUDE.md`
- [x] 3.3 Base del moto g84 migrada a v2 (23:38, aprobado por Santiago): mismos conteos antes y después, integridad y claves foráneas OK; una lectura posterior de la pulsera no duplicó minutos
- [x] 3.4 Transporte HTTP y disparo del ciclo (con la API): hecho en `mobile-sync-simulated` y `mobile-sync-real` (`apps/mobile/api.ts`), disparo a mano con "Actualizar" (`band-catch-up`); la tarea periódica es un change aparte
