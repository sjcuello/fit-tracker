## 1. Implementación

- [x] 1.1 Contrato `dailyQuerySchema` y `dailySummarySchema`, con pruebas
- [x] 1.2 `GET /v1/metrics/daily`, con pruebas contra PostgreSQL (medianoche local, ponderación por minuto, sesión que cruza la medianoche, siesta, días vacíos, otra fuente, otro usuario, consultas inválidas, OpenAPI)
- [x] 1.3 Semana y mes en la web (`period.ts` con pruebas, `PeriodView.tsx`, selector en `App.tsx`)

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test` (175/175) y `pnpm test:integration` (49/49, en un PostgreSQL descartable)
- [x] 2.2 Recorrido con el MCP de Playwright y 40 días simulados: valores de la semana iguales a PostgreSQL, días sin datos sombreados, teclado, modo oscuro, 320 px y paso al día desde la tabla
- [x] 2.3 `/ponytail-review`: se quitaron `has` (repetía `read`) y los textos anterior/siguiente por vista
- [x] 2.4 Actualizar `docs/PROGRESS.md`
