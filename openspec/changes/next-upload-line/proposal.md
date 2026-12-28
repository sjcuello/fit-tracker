## Why

La spec `batched-upload` pide que Ajustes → Segundo plano diga "próximo envío HH:MM" mientras un envío espera. El rediseño de Ajustes (`settings-redesign`) reescribió `BackgroundControl` y dejó afuera esa parte. Visto en el moto g84 (2026-12-28): la lectura de las 15:12 agrupó el envío ("se agrupa, el próximo a las 18:45" en el registro), pero Ajustes solo decía "Cada 15 min · envía cada 4 h, con red".

## What Changes

- `BackgroundControl` vuelve a leer `nextUpload('band')` y suma " · próximo envío HH:MM" a la línea del segundo plano, como hacía antes del rediseño.

## Capabilities

### New Capabilities

- Ninguna.

### Modified Capabilities

- `batched-upload`: "Lo diferido se ve" precisa que la hora va en la misma línea del segundo plano; el rediseño la había perdido.

## Impact

- `apps/mobile/Settings.tsx`.
