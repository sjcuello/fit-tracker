## 1. Parsers

- [x] 1.1 Cantidad de registros (`0x07/0x0A`); verificar `testMessageCountRequest/Response`
- [x] 1.2 Registro por minuto (`0x07/0x0B`); verificar `testMessageDataRequest`, `testMessageDataStepResponse`, `...SingleByte`, `testSpoData`, `...NoCount`, más FC > 127 y FC en reposo
- [x] 1.3 Totales del día (`0x07/0x03`); verificar suma de contenedores

## 2. Flujo

- [x] 2.1 `fetchStepRecords()` sobre `AuthExchange`; verificar que pide todos los registros y que no entra en bucle

## 3. Cierre

- [x] 3.1 `pnpm typecheck` y `pnpm test` en verde, con la salida real reportada
- [x] 3.2 Actualizar `docs/PROGRESS.md` y `docs/REUSE_MATRIX.md`
- [ ] 3.3 **blocked/unverified** — valores contra la Band 10: **requiere hardware** (paso 8: 15–30 min de uso, comparar con la pantalla, captura redactada)
