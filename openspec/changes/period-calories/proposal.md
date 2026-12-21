## Why

`day-calories` mostró las calorías del día (unidad confirmada contra la pantalla de la pulsera el 2026-12-20). Semana y Mes todavía no las muestran.

## What Changes

- Contrato de `GET /v1/metrics/daily`: cada día y el total del rango traen `calories` con las cal de la pulsera (sin convertir) y los minutos que las tienen; el total dice cuántos días cubre.
- API: la misma consulta del resumen suma `calories_raw`.
- Web, Semana y Mes: recuadro "Calorías por día con datos" (promedio en kcal solo de los días con datos) y columna "Calorías" en la tabla día por día.
- Sin dato es ausente: un día sin minutos con calorías no trae `calories` y la tabla muestra "—".
- Fuera de alcance: la app (Historial), distancia.

## Capabilities

### New Capabilities
- `period-calories`: calorías en el resumen por día y en las vistas de período de la web.

### Modified Capabilities
- Ninguna.

## Impact

- `packages/contracts/src/daily.ts`, `apps/api/src/metrics/metrics.service.ts`, `apps/web/src/PeriodView.tsx`. Sin migraciones ni dependencias nuevas.
