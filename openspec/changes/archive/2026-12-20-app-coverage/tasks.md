## 1. Implementación

- [x] 1.1 `heartRateCoverage` en `packages/storage/src/coverage.ts` (horas con FC, horas transcurridas, incompleto con umbral 12), exportada desde `index.ts`, con prueba en `coverage.test.ts` — reusa `HourSummary` de `readHours`
- [x] 1.2 Hoy: detalle de la tarjeta de FC "lpm, mínima y máxima · FC en N de M horas"
- [x] 1.3 Historial: "!" antes del rango de FC y "incompleto" para el lector en un día terminado incompleto; leyenda actualizada; columna de FC de 56 a 62 dp para que entre la marca

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `openspec validate app-coverage`
- [x] 2.2 Moto g84: Hoy muestra "FC en N de M horas" con los datos reales; en Historial la fila entra en 360 dp y un día incompleto muestra "!" — 2026-12-20 18:19, modo oscuro: Hoy "FC en 17 de 19 horas"; en Historial el sábado 19 (primer día con la pulsera, desde la noche) sale "!64–109" y hoy no se marca; la fila entra sin cortarse
