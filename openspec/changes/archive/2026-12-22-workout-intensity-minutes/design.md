## Context

`workout-zones-weeks` ya calcula la FC máxima (`maxHeartRate`) y carga en `load()` los minutos con FC de todos los entrenamientos guardados (`readWorkoutMinutes`), así que no hace falta otra lectura.

## Goals / Non-Goals

**Goals:** minutos moderados, vigorosos y equivalentes de la semana elegida, con umbrales documentados.

**Non-Goals:** contar minutos fuera de entrenamientos; metas, rachas o avisos.

## Decisions

- **Umbrales del ACSM (Garber et al. 2011, Position Stand)**: moderada 64–76 % de la FC máxima, vigorosa 77–95 % (y más). No se usan los límites de las zonas (70 y 80 %) porque las zonas son una escala de 10 en 10 de uso común en relojes, no la definición de intensidad; usar 70 % contaría de menos los minutos moderados. La pantalla muestra los lpm de cada umbral.
- **Equivalente = moderados + 2 × vigorosos**: la OMS 2020 equipara 75 minutos vigorosos a 150 moderados; Garmin y Fitbit cuentan igual.
- **Solo minutos con FC dentro de entrenamientos**, enteros (los mismos que la línea): un minuto sin FC no suma ni resta.
- **Dónde**: `packages/algorithms/src/intensity.ts` (`intensityMinutes`, `INTENSITY_VERSION = 'intensity@1'`, `WHO_WEEKLY_MODERATE = 150`). La pantalla suma por semana con los minutos que ya cargó.

## Risks / Trade-offs

- [La FC máxima es una estimación] → los umbrales se mueven con ella; la pantalla dice de dónde sale.
- [No cuenta actividad fuera de entrenamientos] → dicho en la pantalla; la referencia OMS habla de toda la actividad de la semana.
