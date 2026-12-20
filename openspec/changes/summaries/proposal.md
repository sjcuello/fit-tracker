## Why

Fase 4 del maestro (§15: "Agregados diarios, rangos, calidad, timezone, gráficos"), con la ruta de §9.2 (`GET /v1/metrics/daily`, "resúmenes por fecha y zona") y la UX de §11 ("selector día/semana/mes"). Hoy la web solo muestra un día: para ver una semana o un mes hay que recorrer día por día, y bajar un mes de minutos por la serie temporal serían más de 40.000 puntos por métrica.

## What Changes

- `GET /v1/metrics/daily`: un resumen por día local (pasos, FC y sueño) y el total del rango, para hasta 31 días.
- En la web, selector "Ver: Día / Semana / Mes", con navegación, gráficos por día, tabla día por día y acceso al día completo.
- Fuera de alcance: FC en reposo, SpO2, etapas del sueño en el resumen, comparación entre períodos, tendencias o puntajes propios, app móvil. Solo probado con datos simulados.

Reutilización: no aplica `REUSE_MATRIX.md` (no toca el protocolo de la pulsera).

## Capabilities

### New Capabilities

- `api-daily-summary`: resumen por día y por rango de una pulsera propia.
- `web-period-summary`: vista semanal y mensual en la web.

### Modified Capabilities

(ninguna)

## Impact

- `packages/contracts/src/daily.ts`, `apps/api/src/metrics/`, `apps/web/src` (`period.ts`, `PeriodView.tsx`, `App.tsx`, `api.ts`).
- Sin migraciones, sin tabla `daily_metrics` y sin dependencias nuevas: se calcula al pedirlo desde `minute_metrics` y `sleep_sessions`.
