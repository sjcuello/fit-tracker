## 1. Implementación

- [x] 1.1 Función pura `baseline` en `apps/web/src/sleep.ts`: una noche por día (la más larga, reusa `mainNight`), ventana de 28 días, mediana con mínimo de 7 noches, valor de la última noche; prueba `node:test` en `sleep.test.ts`
- [x] 1.2 La vista Día pide las noches de los 28 días con `sleepNights` (endpoint existente, sin cambios en la API) y filtra las del día
- [x] 1.3 Bloque "Línea de base de 28 días" en la tarjeta Sueño con dos `Tile` (FC durmiendo y HRV): insuficiente con el conteo, o mediana y la última noche contra ella

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `openspec validate web-night-baseline`
- [x] 2.2 Navegador (MCP de Playwright, datos sintéticos, no la base de desarrollo): base insuficiente con pocos días simulados y suficiente con 7 o más, en 320 px y en claro y oscuro — 2026-12-20, Alice (sintética) en el stack local: con 6 noches, "Línea de base insuficiente: 6 de 7 noches" para FC y HRV; tras `pnpm simulate alice --days 14`, 11 noches: FC 53 lpm (última 51, "2 lpm menos") y HRV 52 ms ("igual a la mediana"), igual que la función corrida sobre la respuesta de la API. 320 px sin desborde, en oscuro; claro sin mirar (usa las mismas fichas que el resto)
