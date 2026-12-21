## Why

El estrés automático quedó verificado contra la pantalla de la pulsera (`stress-calibration`), pero solo se veía en Diagnóstico: no se guardaba, no subía y no aparecía en Hoy ni en la web (`band-metrics-discovery` 1.6).

## What Changes

- Cada lectura de la pulsera baja también el archivo de estrés (`rrisqi_data.bin`) y guarda el puntaje de cada medición automática (~cada 30 min) en el minuto en que terminó, como una métrica más de los minutos.
- El puntaje sube con el lote (`stressScore` en el contrato) y se guarda en `minute_metrics.stress_score` (migración `0007`).
- `GET /v1/metrics/timeseries` acepta `metric=stress` (unidad `score`) y la exportación lo incluye.
- Hoy (app) y Día (web) muestran el mínimo y el máximo del día, con la cantidad de mediciones. Sin mediciones, "sin dato", nunca 0.

## Capabilities

### New Capabilities
- `stress-storage`: el estrés de la pulsera guardado, subido y visible.

### Modified Capabilities
- Ninguna.

## Impact

`infra/db/migrations/0007_minute_stress.sql`, `packages/contracts`, `packages/storage` (migración del teléfono 4, `saveStressEntries`, `readHours`), `apps/api` (ingesta, series, exportación), `apps/mobile` (`band.ts`, Hoy) y `apps/web` (Día).
