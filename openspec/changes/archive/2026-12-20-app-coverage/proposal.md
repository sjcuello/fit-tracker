## Why

Gate de la Fase 4 del maestro ("calidad visible"): la app tiene que mostrar cuánto del día cubrió la pulsera. Hoy la tarjeta de FC dice "N minutos medidos", pero la Band 10 no mide FC cada minuto (≈170 minutos de FC en un día completo con la pulsera puesta), así que ese número no dice si el día está completo. Una hora con al menos un minuto de FC quiere decir que la pulsera estaba puesta y sincronizó; una hora sin ninguno es un hueco. Los pasos no sirven como señal de cobertura (una hora quieta tiene 0 pasos).

## What Changes

- Regla de cobertura en una función pura compartida (`heartRateCoverage` en `packages/storage`, con prueba de `node:test`): horas con FC, horas transcurridas (24 en un día pasado; en el de hoy, las que pasaron contando la actual) y "incompleto" (día terminado con FC en menos de 12 horas).
- Hoy: el detalle de la tarjeta de FC pasa a "lpm, mínima y máxima · FC en N de M horas", en lugar de los minutos medidos.
- Historial: un día terminado incompleto muestra "!" antes del rango de FC y el lector de pantalla dice "incompleto"; el día de hoy nunca se marca. La leyenda explica la marca.
- Ausente ≠ 0: un día sin ninguna FC sigue "Sin datos"/"—", sin marca de incompleto.
- Fuera de alcance: cobertura en la web, umbral configurable, cobertura de sueño.

## Capabilities

### New Capabilities

- `app-coverage`: cobertura del día en horas con FC, en Hoy y en Historial.

### Modified Capabilities

- Ninguna.

## Impact

- `packages/storage/src/coverage.ts` (nuevo) y su prueba, exportado desde `index.ts`.
- `apps/mobile/DayScreen.tsx` (detalle de la tarjeta de FC) y `apps/mobile/History.tsx` (marca y leyenda).
