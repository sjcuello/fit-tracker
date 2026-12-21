## 1. Implementación

- [x] 1.1 Contrato: métrica `calories`, unidad `cal` y función `kcal`, con prueba
- [x] 1.2 API: columna `calories_raw` para la métrica, con prueba de integración
- [x] 1.3 Web: recuadro "Calorías" en la vista Día
- [x] 1.4 App: tarjeta "Calorías" en Hoy

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration` (Postgres descartable), `openspec validate day-calories`
- [x] 2.2 Web y moto g84: hoy muestra 208 kcal o más, igual que la pulsera
