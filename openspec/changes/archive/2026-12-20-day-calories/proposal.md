## Why

La app guarda las calorías de la pulsera desde el principio, pero no se mostraban porque no se conocía la unidad. El 2026-12-20 (21:21) se confirmó con la pantalla de la pulsera: los minutos vienen en calorías chicas (la suma del día, 207.909, da 208 kcal) y la pulsera muestra 208 kcal. La distancia no se muestra todavía: la suma de los minutos da 3 % más que la pantalla (ver `docs/DEVICE_CAPABILITIES.md`).

## What Changes

- Contrato: `calories` pasa a ser una métrica de `GET /v1/metrics/timeseries`, con unidad `cal` (lo que manda la pulsera, sin convertir), y una sola función que pasa de cal a kcal.
- API: la métrica `calories` lee `calories_raw`.
- Web, vista Día: recuadro "Calorías" con el total del día en kcal.
- App, Hoy: tarjeta "Calorías" con el total del día en kcal.
- Sin dato es ausente: un día sin minutos con calorías no muestra 0.
- Fuera de alcance: calorías en Semana y Mes, distancia, y si el número incluye el gasto en reposo (se muestra lo que muestra la pulsera).

## Capabilities

### New Capabilities
- `day-calories`: calorías del día según la pulsera, en la web y en la app.

### Modified Capabilities
- Ninguna.

## Impact

- `packages/contracts/src/metrics.ts`, `apps/api/src/metrics/metrics.service.ts`, `packages/storage/src/repositories.ts`, `apps/mobile/DayScreen.tsx`, `apps/web/src/App.tsx`, `apps/web/src/DayView.tsx`. Sin migraciones ni dependencias nuevas.
