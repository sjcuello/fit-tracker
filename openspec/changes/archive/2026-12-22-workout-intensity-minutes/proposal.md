## Why

Paso 2 de los cinco de la pestaña Ejercicio (ver `workout-zones-weeks`). Los minutos de entrenamiento no dicen cuánto esfuerzo hubo: 56 minutos de caminata tranquila valen lo mismo que 56 de trote. Garmin, Fitbit y Google Fit miden la semana en minutos de intensidad (los vigorosos valen doble) contra la referencia de la OMS de 150 minutos moderados por semana. Ya tenemos la FC de cada minuto de los entrenamientos y la FC máxima (`workout-hr-zones`). Fase 4 del maestro (§10 estadísticas propias con fórmula documentada y versión; §11 punto 4).

## What Changes

- Minutos de intensidad de la semana elegida, de los minutos con FC dentro de sus entrenamientos: moderados (64 a 76 % de la FC máxima) y vigorosos (77 % o más), más el total equivalente (moderados + 2 × vigorosos).
- La referencia de la OMS (150 minutos moderados o 75 vigorosos por semana) se muestra como dato, sin metas, rachas ni premios (el maestro deja la gamificación afuera).
- Sin año de nacimiento no hay minutos de intensidad, igual que las zonas.
- Sin cambios en API, contrato, esquema ni pulsera. Nada **BREAKING**.

## Capabilities

### New Capabilities

### Modified Capabilities
- `workout-hr-zones`: suma los minutos de intensidad con sus umbrales y versión.
- `app-workouts-tab`: la semana elegida muestra sus minutos de intensidad.

## Impact

- `packages/algorithms/src/intensity.ts` con pruebas.
- `apps/mobile/Workouts.tsx`: una línea más en la tarjeta de semanas.
- Solo cuenta minutos dentro de entrenamientos: caminar sin iniciar un entrenamiento no suma (la pantalla lo dice). Contar el día entero queda para después, si la FC de todo el día resulta confiable minuto a minuto.
