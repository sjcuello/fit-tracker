## Why

Santiago pidió revisar la web con sus datos reales (`web-ui-redesign` 3.3). La revisión del 22/12, con Playwright en tamaño computadora y teléfono, encontró textos y números que engañan aunque los datos estén bien:

- La noche del 21/12 dice 6 h 23 min, pero sus etapas suman 6 h 44 min: la pulsera manda 21 min "Despierto" antes del inicio de la sesión, y la web los suma sin decirlo.
- En Semana y Mes, un día sin datos muestra "0" en "Minutos con pasos" y "Sesiones" (ausente ≠ 0).
- Mes arranca con 18 días vacíos antes del primer dato, en la tabla y en los gráficos.
- La tarjeta "Sesión de sueño más larga" muestra un promedio.
- Un día incompleto (el 19/12: 13 pasos, 1 h de FC) baja los promedios de pasos y calorías.
- "No hay datos de esta pulsera y fuente": "fuente" es jerga interna.
- En la app, Hoy muestra "Al día" mientras carga, antes de "350 datos sin enviar".

## What Changes

- Sueño: la duración sigue siendo la de la sesión que informa la pulsera; si hay etapas fuera de ella, se dice cuánto y cuándo ("21 min despierto antes del inicio de la sesión, de 02:03 a 02:24").
- Semana y Mes: "Sin datos" en minutos con pasos y sesiones de un día sin esos datos; el período empieza en el primer día con datos; los promedios dejan afuera los días incompletos y lo dicen; la tarjeta de sueño se llama "Sueño promedio".
- Textos vacíos sin "fuente".
- App: la píldora de estado no dice "Al día" hasta saber cuántos datos faltan enviar.

Fuera de alcance: la sincronización caída del 21/12 (Tailscale apagado en la Mac), que no es un error de código.

## Capabilities

### New Capabilities

### Modified Capabilities
- `web-period-summary`: lo ausente en la tabla, inicio del período y promedios sin días incompletos.
- `web-sleep`: etapas fuera de la sesión.
- `web-day-view`: texto sin "fuente".
- `daily-use`: estado de envío mientras carga.

## Impact

`apps/web/src/PeriodView.tsx`, `period.ts`, `SleepView.tsx`, `sleep.ts`, `DayView.tsx` y sus tests; `apps/mobile/DayScreen.tsx`. Sin cambios de API ni de base.
