## Why

Paso 3 de los cinco de la pestaña Ejercicio (ver `workout-zones-weeks`). Un número suelto ("56 min") dice poco sin saber si es mucho o poco para vos; Strava y Huawei Health comparan cada entrenamiento con los propios del mismo tipo. Es barato: son los entrenamientos que ya están en el teléfono. Fase 4 del maestro (§11 punto 4).

## What Changes

- En el detalle de cada entrenamiento, una línea que lo compara por duración con los anteriores del mismo tipo: "Primer entrenamiento de este tipo", "El más largo de este tipo hasta ahora (N en total)" o "X min más (o menos) que tu promedio de este tipo (N anteriores)"; sin nombre del tipo en la frase para no tener que concordar el género de ~110 nombres.
- Solo duraciones que dio la pulsera; un entrenamiento sin duración no se compara, y los anteriores sin duración no cuentan.
- La pestaña lee todos los entrenamientos guardados, no solo los de las últimas 12 semanas.
- Sin cambios en API, contrato, esquema ni pulsera. Nada **BREAKING**.

## Capabilities

### New Capabilities

### Modified Capabilities
- `app-workouts-tab`: el detalle compara con los anteriores del mismo tipo.

## Impact

- `packages/storage/src/workouts.ts`: `compareWorkout` pura, con pruebas.
- `apps/mobile/Workouts.tsx`: una línea en el detalle.
