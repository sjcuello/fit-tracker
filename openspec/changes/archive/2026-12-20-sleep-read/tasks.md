## 1. Implementación

- [x] 1.1 Contrato `sleepQuerySchema` y `sleepNightsSchema`, con pruebas
- [x] 1.2 `GET /v1/sleep/sessions`, con pruebas contra PostgreSQL (otro usuario, bordes, sin etapas, revisión, páginas)
- [x] 1.3 Sección "Sueño" en la web, con pruebas de tramos y totales

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test` (171/171) y `pnpm test:integration` (47/47)
- [x] 2.2 Recorrido con el MCP de Playwright y datos simulados: valores iguales a PostgreSQL, teclado, modo oscuro, 320 px y día sin noche
- [x] 2.3 `/ponytail-review`: gráfico cortado en pantallas de 320 px y unidad faltante en la base de HRV, corregidos
- [x] 2.4 Actualizar `docs/PROGRESS.md`
