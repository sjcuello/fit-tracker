## Why

La Fase 4 del maestro pide "calidad visible": que se vea cuánto de cada día está medido. Hoy la web dice "N de M min medidos" para la FC, pero la Huawei Band 10 no mide la FC cada minuto (≈170 minutos con FC en un día entero de uso), así que el número parece alarmantemente bajo y no sirve como señal de calidad. Una hora con al menos un minuto de FC dice que la pulsera estuvo puesta y sincronizó; una hora sin ninguno es un hueco. Los pasos no sirven como señal de cobertura: quieto no hay pasos.

## What Changes

- API (`GET /v1/metrics/daily`): `heartRate.hours` por día, las horas locales (zona del usuario) con al menos un minuto de FC, calculadas en SQL sobre `minute_metrics`; y en el total del rango, la suma. Sin migración.
- Web, vista Día: la ficha FC promedio dice "FC en N de M horas" (M = 24 en un día pasado, las horas empezadas en el de hoy), desde la serie que ya tiene. Los minutos siguen en la tabla por hora.
- Web, vista Semana/Mes: por día, "N de 24 h" con FC en la tabla (columna "Horas con FC") y en la lectura del gráfico de FC por día; un día pasado con FC en menos de 12 de 24 horas dice "día incompleto" en texto. La ficha FC promedio dice cuántas horas con FC y cuántos días incompletos hubo. Hoy cuenta contra las horas empezadas y nunca es incompleto antes de terminar.
- Ausente ≠ 0: un día sin ninguna FC sigue siendo "Sin datos", no un día incompleto.
- Fuera de alcance: cobertura en la app móvil, umbral configurable, días de 23 o 25 horas en la vista de período (Córdoba no cambia la hora).

## Capabilities

### New Capabilities

- `web-coverage`: cobertura de FC por horas y días incompletos en el dashboard web.

### Modified Capabilities

- `api-daily-summary`: el resumen diario y el total suman las horas con FC.
- `web-day-view`: el resumen de FC indica horas con FC en vez de minutos medidos.

## Impact

- `packages/contracts/src/daily.ts` (campo `hours`, requerido en `heartRate`) y `contracts.test.ts`.
- `apps/api/src/metrics/metrics.service.ts` y `apps/api/test/sync.itest.ts`.
- `apps/web/src/day.ts` (`coverage`), `period.ts` (`heartCoverage`), sus pruebas, `DayView.tsx`, `PeriodView.tsx` y `App.tsx` (horas empezadas de hoy).
