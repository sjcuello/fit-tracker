## 1. Implementación

- [x] 1.1 Contrato `dataExportSchema`, con pruebas
- [x] 1.2 `GET /v1/export` en partes y en una sola transacción de lectura, con pruebas contra PostgreSQL (coincide con lo guardado, más de una página, nulos, otro usuario, descarga cortada)
- [x] 1.3 Botón "Exportar mis datos" en la web, con pruebas de `exportData`

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test` (174/174) y `pnpm test:integration` (51/51)
- [x] 2.2 Medición con 30 días sintéticos: 14,0 MB, 0,3–0,5 s
- [x] 2.3 Recorrido con el MCP de Playwright y datos simulados (2 días de Alice): el archivo descargado trae 1335 minutos y 1 noche con 24 tramos, igual que lo cargado
- [x] 2.4 Actualizar `docs/PROGRESS.md`
