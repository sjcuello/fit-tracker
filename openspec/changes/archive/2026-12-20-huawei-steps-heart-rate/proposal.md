## Why

Pasos y frecuencia cardíaca histórica son las primeras lecturas de la Fase 2 (maestro §5.3) y el paso 8 de `docs/PROGRESS.md`. En la Band 10 los dos viajan en el mismo registro por minuto del servicio de fitness (`0x07`), así que se portan juntos. Se verifica **sin hardware** con los vectores de Gadgetbridge.

## What Changes

- Parsers en `packages/protocols`: cantidad de registros (`0x07/0x0A`), registros por minuto (`0x07/0x0B`: pasos, calorías, distancia, FC, SpO2, FC en reposo y campos no mapeados) y totales del día (`0x07/0x03`).
- `fetchStepRecords()` sobre `AuthExchange`: cuenta y pide cada registro, sin poder quedar en bucle si la pulsera devuelve números de registro raros.
- Solo lecturas.
- Fuera de alcance: FC "casi en vivo" (re-pedir cada 3 min, BHS), FC puntual `0x19` (BHS), sueño (`0x07/0x0C–0x0D` y diccionario 700013), persistencia y unidades de calorías/distancia. Son changes posteriores.

Reutilización: fila "Pasos + FC/SpO2/FC reposo por minuto" de `docs/REUSE_MATRIX.md` (GB `b7bbf2c3b`: `FitnessData.MessageCount/MessageData.StepResponse/FitnessTotals`, `GetStepDataCountRequest`, `GetStepDataRequest`).

Hardware: no requiere la pulsera. **Sin captura propia con datos**: la primera sincronización del 2026-12-19 no trajo muestras (banda recién reseteada). Valores contra la Band 10 quedan `unverified`.

## Capabilities

### New Capabilities

- `huawei-steps-heart-rate`: lectura de los registros de actividad por minuto (pasos, FC y demás) y de los totales del día.

### Modified Capabilities

(ninguna)

## Impact

- `packages/protocols/src/huawei/`: nuevo `fitness.ts` y su test; helper de tests `__fixtures__/zero-iv.ts` compartido con `capabilities.test.ts`.
- Sin dependencias nuevas.
