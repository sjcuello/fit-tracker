## Why

Para usar la pulsera todos los días hay que saber cuándo cargarla, y hoy la batería solo se ve en la pantalla de diagnóstico. La lectura ya existe (`0x01/0x08`, probada con la Band 10 el 2026-12-19: 68 %). Santiago dejó libertad para seguir con mejoras que no necesiten el teléfono (2026-12-20); la prueba física queda para cuando vuelva.

## What Changes

- Cada lectura de la pulsera ("Actualizar", lectura automática y segundo plano) también pide el nivel de batería, solo lectura, y lo guarda en el teléfono con la hora.
- Si pedir la batería falla, la lectura de datos sigue valiendo: la batería queda con el último valor conocido.
- Hoy muestra la batería y de cuándo es; por debajo del 20 % avisa que conviene cargarla.
- Fuera de alcance: enviar la batería a la API, notificaciones del sistema, historial de batería.

## Capabilities

### New Capabilities

- `band-battery`: nivel de batería de la pulsera a la vista en la app.

### Modified Capabilities

- Ninguna.

## Impact

- `apps/mobile/band.ts` (lectura y guardado), `apps/mobile/DayScreen.tsx` (mostrarla), `packages/protocols` (si hace falta, una función pura para el porcentaje, con prueba).
