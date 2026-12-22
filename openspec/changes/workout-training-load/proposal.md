## Why

Paso 4 de los cinco de la pestaña Ejercicio (ver `workout-zones-weeks`). Huawhoop (inspiración), Whoop, Garmin y Huawei Health dicen si la semana fue más o menos exigente que lo habitual, comparando la carga de la semana con la de las semanas anteriores. Con zonas de FC por minuto ya tenemos lo necesario. Fase 4 del maestro (§10: estadísticas propias con fórmula documentada, versión y sin promesas médicas).

## What Changes

- Carga de cada entrenamiento con el TRIMP de Edwards (minutos en cada zona × número de zona), sumada por semana.
- La semana elegida muestra su carga y, si hay al menos 4 semanas completas de entrenamientos antes, la compara con el promedio de esas 4: "más baja que lo habitual", "parecida" o "más alta". Sin eso, dice desde cuándo se va a poder comparar (con datos desde el 22/12, desde la semana del 18/01).
- Sin consejos de entrenamiento ni de riesgo de lesión: la relación carga aguda/crónica está discutida en la literatura y es uso de bienestar.
- Sin año de nacimiento no hay carga, igual que las zonas. Sin cambios en API, contrato, esquema ni pulsera. Nada **BREAKING**.

## Capabilities

### New Capabilities

### Modified Capabilities
- `workout-hr-zones`: carga TRIMP de Edwards por entrenamiento y comparación de la semana con las 4 anteriores.
- `app-workouts-tab`: la semana elegida muestra su carga y la comparación.

## Impact

- `packages/algorithms/src/training-load.ts` con pruebas.
- `apps/mobile/Workouts.tsx`: una línea más en la tarjeta de semanas.
- Hasta tener 4 semanas de entrenamientos (no antes del 18/01) solo se ve la carga, sin comparación: la comparación con datos reales queda `blocked/unverified` hasta entonces.
