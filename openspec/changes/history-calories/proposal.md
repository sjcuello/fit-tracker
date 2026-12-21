## Why

Las calorías ya se muestran en Hoy (`day-calories`) y en Semana y Mes de la web (`period-calories`), pero Historial de la app solo tiene pasos, FC y sueño por día.

## What Changes

- App, Historial: recuadro "Calorías por día con datos" (promedio en kcal solo de los días con calorías) y columna de kcal por día, con "—" para los días sin dato. El lector de pantalla también las lee.
- Sale de la misma consulta por hora que ya usa (`readHours`, que suma `calories_raw` desde `day-calories`) y convierte con `kcal()` del contrato.
- Fuera de alcance: distancia.

## Capabilities

### New Capabilities
- `history-calories`: calorías por día en Historial de la app.

### Modified Capabilities
- Ninguna.

## Impact

- `apps/mobile/History.tsx`. Sin cambios en la API, migraciones ni dependencias.
