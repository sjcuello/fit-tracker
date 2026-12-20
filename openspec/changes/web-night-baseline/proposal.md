## Why

La Fase 4 del maestro ("Reporte de métricas y baseline") pide una línea de base con el gate "baseline insuficiente claramente identificado" y "métrica ausente no es cero". En la web, la tarjeta de sueño del día muestra la FC y la HRV de esa noche sin nada con qué compararlas.

## What Changes

- En la vista Día, la tarjeta Sueño suma un bloque "Línea de base de 28 días" con dos fichas: FC promedio durmiendo (`avgHeartRateBpm`) y HRV promedio (`avgHrvMs`).
- Cada ficha es la mediana (no la media de medias) de las noches de los 28 días hasta el día elegido, una por día (la sesión más larga, para que una siesta no cuente como otra noche). Una noche sin el valor se saltea, nunca cuenta como 0.
- Con menos de 7 noches con el valor: "Insuficiente" y "Línea de base insuficiente: N de 7 noches con HRV", sin mediana.
- Con base: la mediana, cuántas noches la forman y la última noche contra la mediana (diferencia en lpm o ms), o que la última noche no tiene el valor.
- Se muestran como valores que informa la pulsera, sin interpretación ni lectura médica.
- La web pide las noches de los 28 días en un solo pedido al endpoint existente (`GET /v1/sleep/sessions`, paginado con `nextCursor`) y filtra las del día; sin cambios en la API.
- Fuera de alcance: baseline en la app móvil, otras métricas (SpO2, respiración), ventanas configurables.

## Capabilities

### New Capabilities

- `web-night-baseline`: línea de base nocturna de FC y HRV en el dashboard web.

### Modified Capabilities

- Ninguna.

## Impact

- `apps/web/src/sleep.ts` (función pura `baseline`) y su prueba en `sleep.test.ts`.
- `apps/web/src/SleepView.tsx`, `DayView.tsx` y `App.tsx` (pedido de 28 días de noches).
