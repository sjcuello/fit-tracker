## Why

Las alertas oficiales en Ajustes y en sus notificaciones dicen las horas en formato de 12 h y con el día de la semana suelto ("hasta el mar, 8:59 p. m."), mientras el resto de Ajustes usa 24 h y un solo formato corto desde `settings-redesign` ("hoy 14:30"). Quedó anotado como pendiente al cerrar ese change. Fase 4 del maestro (§11, UX diaria).

## What Changes

- Las horas de inicio y fin de una alerta pasan a 24 h y relativas al día: "hasta hoy 20:59", "desde hoy 21:00 hasta mañana 02:59", "hasta el jue 24 02:59" más adelante.
- Igual en Ajustes y en la notificación (las dos usan `alertSummary`).
- Sin cambios en qué alertas se muestran ni en cuándo se notifican. Sin API, contrato, esquema ni pulsera. Nada **BREAKING**.

## Capabilities

### New Capabilities

### Modified Capabilities
- `weather-alerts`: fija cómo se dicen las horas de una alerta.

## Impact

- `packages/contracts/src/time-text.ts`: `dayAndHour` (futuro: hoy, mañana o día de la semana con fecha) junto a `shortTime`, con prueba.
- `apps/mobile/weatherAlerts.ts`: `alertSummary` usa `dayAndHour`.
