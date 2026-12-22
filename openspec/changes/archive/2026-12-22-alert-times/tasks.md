## 1. Texto

- [x] 1.1 `dayAndHour` en `packages/contracts/src/time-text.ts` con prueba: hoy, mañana, ayer, otro día y ninguna "p. m.".
- [x] 1.2 `alertSummary` en `apps/mobile/weatherAlerts.ts` con `dayAndHour` ("desde … hasta …"); `pnpm lint`, `pnpm typecheck` y pruebas de contracts en verde.

## 2. Verificación

- [x] 2.1 En el moto g84: las alertas vigentes en Ajustes dicen las horas en 24 h. La notificación: se ve en la próxima alerta nueva; si no llega una, `blocked/unverified`.

## 3. Cierre

- [x] 3.1 `docs/PROGRESS.md` y mensaje de commit.

## Notas (22/12)

- 17 pruebas de contracts en verde (nueva: `dayAndHour` con hoy, mañana, ayer y otro día); `pnpm typecheck` y `pnpm lint` en verde.
- 2.1 en el moto g84 (después de reconectarlo): Ajustes muestra "Tormentas. Nivel grave, hasta hoy 20:59 (SMN)" y "Tormentas. Nivel moderado, desde hoy 21:00 hasta mañana 02:59 (SMN)". La notificación usa el mismo texto pero no se vio: queda `blocked/unverified` hasta la próxima alerta nueva.
