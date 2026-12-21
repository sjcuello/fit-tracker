## 1. Parsers

- [x] 1.1 Cantidad de registros (`0x07/0x0A`); verificar `testMessageCountRequest/Response`
- [x] 1.2 Registro por minuto (`0x07/0x0B`); verificar `testMessageDataRequest`, `testMessageDataStepResponse`, `...SingleByte`, `testSpoData`, `...NoCount`, más FC > 127 y FC en reposo
- [x] 1.3 Totales del día (`0x07/0x03`); verificar suma de contenedores

## 2. Flujo

- [x] 2.1 `fetchStepRecords()` sobre `AuthExchange`; verificar que pide todos los registros y que no entra en bucle

## 3. Cierre

- [x] 3.1 `pnpm typecheck` y `pnpm test` en verde, con la salida real reportada
- [x] 3.2 Actualizar `docs/PROGRESS.md` y `docs/REUSE_MATRIX.md`
- [x] 3.3 Valores contra la Band 10 (2026-12-20, 21:14): pasos del día 5.570 en la pulsera y en la app; FC 72 lpm en la pulsera y última muestra guardada 72 lpm (21:10). Ver `docs/DEVICE_CAPABILITIES.md`
