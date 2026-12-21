## Why

Santiago quiere enterarse de las alertas meteorológicas oficiales donde está. La Band 10 no tiene un mensaje de alertas: Gadgetbridge no tiene ninguno para Huawei, así que la alerta llega como notificación del teléfono.

## What Changes

- Cada 30 min, en la misma tarea de segundo plano, la app consulta las alertas oficiales para la ubicación guardada (la de `band-weather`):
  - **Argentina:** feeds públicos del SMN, alertas y avisos a muy corto plazo.
  - **Brasil:** INMET.
  - **Otros países:** sin fuente; la app lo dice.
- Una alerta vigente cuyo polígono contiene la ubicación genera **una notificación** por alerta, no una por consulta. Muestra el evento, el nivel y hasta cuándo rige.
- Ajustes muestra las alertas vigentes y el crédito "Alertas: SMN / INMET".

## Capabilities

### New Capabilities
- `weather-alerts`: alertas oficiales (SMN en Argentina, INMET en Brasil) como notificación del teléfono.

### Modified Capabilities
- Ninguna.

## Impact

- `apps/mobile` (consulta, lectura de CAP, punto en polígono, notificaciones, Ajustes) y `docs/third-party.md`.
- **Dependencia nueva:** `expo-notifications`. Necesita el OK de Santiago al implementar.
- **Terceros:** SMN e INMET no reciben la ubicación: el feed se descarga entero y el cruce se hace en el teléfono.
- Depende de la ubicación guardada de `band-weather`.
