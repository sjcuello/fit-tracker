## 1. Texto

- [x] 1.1 `dayAndHour` en `packages/contracts/src/time-text.ts` con prueba: hoy, mañana, ayer, otro día y ninguna "p. m.".
- [x] 1.2 `alertSummary` en `apps/mobile/weatherAlerts.ts` con `dayAndHour` ("desde … hasta …"); `pnpm lint`, `pnpm typecheck` y pruebas de contracts en verde.

## 2. Verificación

- [ ] 2.1 En el moto g84: las alertas vigentes en Ajustes dicen las horas en 24 h. La notificación: se ve en la próxima alerta nueva; si no llega una, `blocked/unverified`.

## 3. Cierre

- [x] 3.1 `docs/PROGRESS.md` y mensaje de commit.

## Notas (22/12)

- 17 pruebas de contracts en verde (nueva: `dayAndHour` con hoy, mañana, ayer y otro día); `pnpm typecheck` y `pnpm lint` en verde.
- 2.1 `blocked/unverified`: el moto g84 se desconectó de adb antes de instalar; falta ver las alertas en Ajustes con la versión nueva. La notificación se ve con la próxima alerta nueva.
