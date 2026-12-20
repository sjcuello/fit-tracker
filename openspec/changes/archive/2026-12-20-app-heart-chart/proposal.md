## Why

En Hoy la frecuencia cardíaca es solo un rango del día y una columna por hora: no se ve cómo se movió. La web tiene un gráfico por minuto; la app no. Santiago lo pidió (2026-12-20).

## What Changes

- Gráfico de FC del día en Hoy: una columna por cada 15 minutos con la mínima y la máxima, desde la base local.
- Los tramos sin datos se ven como "sin datos" (gris), nunca como 0 ni interpolados.
- Sin dependencias nuevas: se dibuja con `View`s de React Native.
- Fuera de alcance: tocar el gráfico para ver valores, zoom, gráficos en Historial.

## Capabilities

### New Capabilities

- `app-heart-chart`: gráfico de FC del día en la app.

### Modified Capabilities

- Ninguna.

## Impact

- `packages/storage` (lectura por tramos con prueba), `apps/mobile/DayScreen.tsx`.
