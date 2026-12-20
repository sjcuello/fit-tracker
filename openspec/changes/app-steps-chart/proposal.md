## Why

En Hoy los pasos son solo el total del día; para ver cómo se repartieron hay que bajar a la lista por hora. La tarjeta de FC ya tiene su gráfico; la de pasos no. Santiago lo pidió (2026-12-20).

## What Changes

- Gráfico de pasos por hora en la tarjeta de pasos de Hoy: 24 columnas, desde la base local (`readHours`, que suma los deltas por minuto de cada hora; nunca acumulados).
- Una hora pasada sin minutos medidos se ve gris ("sin datos"), nunca como 0; una hora medida con 0 pasos es un 0 real (columna vacía, sin gris); las horas que todavía no pasaron quedan vacías.
- La escala, las horas y el marco se comparten con el gráfico de FC. Sin dependencias nuevas: se dibuja con `View`s.
- Fuera de alcance: tocar el gráfico para ver valores, gráficos en Historial.

## Capabilities

### New Capabilities

- `app-steps-chart`: gráfico de pasos por hora del día en la app.

### Modified Capabilities

- Ninguna.

## Impact

- `apps/mobile/DayScreen.tsx` (solo la tarjeta de pasos y los gráficos).
