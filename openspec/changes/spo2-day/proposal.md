## Why

El SpO2 automático quedó activado el 20/12 (`band-metrics-discovery` 1.3), y las muestras ya se decodifican, se guardan por minuto (`minute_metrics.spo2`), suben (`spo2Percent`) y la API las sirve (`metric=spo2`). Pero ninguna pantalla las muestra: solo se ve el promedio de la noche. No había forma de ver si llegaban ni de compararlas con la pulsera (1.6).

## What Changes

- Hoy (app) y Día (web) muestran el SpO2 del día: mínimo y máximo, con la cantidad de mediciones. Sin mediciones, "sin dato", nunca 0.
- `readHours` suma `spo2Count`, `spo2Min` y `spo2Max` por hora, como el estrés.
- Sin migraciones ni cambios de contrato: la columna, el campo del lote y la serie ya existen.

## Capabilities

### New Capabilities
- `spo2-day`: el SpO2 por minuto de la pulsera visible en el día.

### Modified Capabilities
- Ninguna.

## Impact

`packages/storage` (`readHours`), `apps/mobile` (Hoy) y `apps/web` (Día).
