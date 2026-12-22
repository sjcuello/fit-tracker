## Why

El 22/12 Santiago hizo un levantamiento de pesas y anotó la pantalla de resumen de la pulsera (`workout-screens` 0.1). La lectura coincide y confirma que las calorías del entrenamiento vienen en kcal, sin multiplicar (50 = 50 kcal). La app y la web las tenían ocultas hasta esa confirmación, no muestran el tipo y redondean la duración a minutos (19 min contra 18:33 en la pulsera).

## What Changes

- App (Historial) y web (Día): calorías del entrenamiento en kcal.
- Nombre del tipo solo para los códigos confirmados contra la pulsera: por ahora 140 = "Levantamiento de pesas". Un código sin confirmar se muestra como "Tipo sin confirmar", sin inventar nombres.
- Duración con segundos, como en la pulsera: "18 min 33 s".
- Distancia en km con dos decimales, como la pulsera: la caminata del 22/12 a las 14:50 mostró "0,11 km" en la pantalla y trajo `distanceRaw` 110, así que viene en metros.

## Capabilities

### New Capabilities
- `workout-details`: calorías, tipo y duración de un entrenamiento, iguales en la app y la web.

### Modified Capabilities

## Impact

`packages/contracts/src/workouts.ts` (tres funciones puras compartidas y su test), `apps/web/src/WorkoutsView.tsx`, `apps/mobile/History.tsx`. Sin cambios de API, base ni sincronización: `caloriesRaw`, `distanceRaw` y `activityCode` ya viajan.
