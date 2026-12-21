## Why

La Fase 4 pide SpO2, estrés y entrenamientos según la capacidad detectada. Hoy: SpO2 promedio aparece como "—", el archivo de estrés llega vacío y los entrenamientos nunca se probaron (`DEVICE_CAPABILITIES.md`).

## What Changes

- Investigar por qué no hay SpO2 (¿falta activar la medición automática en la pulsera, que es una escritura?), si el estrés necesita activarse, y si la Band 10 entrega entrenamientos por el protocolo.
- Toda escritura en la pulsera necesita autorización de Santiago antes.
- Lo que la pulsera entregue se guarda y se muestra; lo que no, queda `unsupported` o `unknown` con evidencia.

## Capabilities

### New Capabilities
- `band-metrics-discovery`: SpO2, estrés y entrenamientos según lo que entregue la Band 10.

### Modified Capabilities
- Ninguna.

## Impact

- `packages/protocols`, `apps/mobile`, `docs/DEVICE_CAPABILITIES.md`; quizás contratos y API si aparecen datos nuevos.
