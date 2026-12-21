## 1. Implementación

- [x] 1.1 Contrato: `calories` en el día y en el total del resumen
- [x] 1.2 API: suma de `calories_raw` en el resumen, con prueba de integración
- [x] 1.3 Web: recuadro y columna de calorías en Semana y Mes

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration` (Postgres descartable), `openspec validate period-calories`
- [x] 2.2 Web (Playwright): Semana con datos reales muestra hoy 208 kcal
