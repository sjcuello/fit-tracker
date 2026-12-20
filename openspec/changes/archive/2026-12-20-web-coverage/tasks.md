## 1. Implementación

- [x] 1.1 Contrato: `hours` en `heartRate` del día y del total (`packages/contracts/src/daily.ts`), prueba en `contracts.test.ts`
- [x] 1.2 API: horas locales distintas con FC en el SQL del resumen diario (`metrics.service.ts`) y su suma en el total; prueba de integración en `sync.itest.ts`
- [x] 1.3 Web Día: función pura `coverage` en `day.ts` con prueba; la ficha FC promedio dice "FC en N de M horas"
- [x] 1.4 Web Período: función pura `heartCoverage` en `period.ts` con prueba (umbral 12 h, hoy nunca incompleto, sin FC no es incompleto); columna "Horas con FC", lectura del gráfico y ficha con días incompletos; `App.tsx` pasa las horas empezadas de hoy

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration` (Postgres descartable), `openspec validate web-coverage`
- [x] 2.2 Navegador (MCP de Playwright, datos sintéticos, no la base de desarrollo): vista Día con "FC en N de M horas" en un día pasado y en hoy; vista Semana/Mes con "Horas con FC", un día incompleto en la tabla y en la lectura del gráfico, y la cuenta en la ficha; 320 px, claro y oscuro — 2026-12-20, Alice (sintética) en el stack local: Día de hoy "FC en 12 de 19 horas"; Semana 14–20/12: ficha "148 h con FC en 7 de 7 días; 0 días incompletos", columna "Horas con FC" (17, 24, …, 23 de 24 h; hoy 12 de 19 h); 320 px sin desborde, en oscuro. Ningún día sintético queda por debajo de 12 horas, así que "día incompleto" en la web no se vio (lo cubre la prueba de `period.ts`; en la app se vio con datos reales). Claro visto después, a 390 px: ficha y explicación legibles. Para verlo hizo falta reiniciar el contenedor web: Vite no recargó el contrato cambiado
