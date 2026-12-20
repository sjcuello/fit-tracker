## 1. Implementación

- [x] 1.1 `readHeartRate` en `packages/storage`: mínima y máxima por tramo, solo tramos con datos, con prueba — trunca el índice del tramo con `CAST`: con el tamaño como parámetro, SQLite dividía con decimales
- [x] 1.2 Gráfico en la tarjeta de FC de Hoy, con escala, horas y tramos sin datos en gris, en claro y oscuro — dibujado con `View`s, sin dependencias; los tramos que todavía no pasaron quedan vacíos

## 2. Verificación

- [x] 2.1 `pnpm lint`, typecheck, `pnpm test` — lint y typecheck sin errores; 200 pruebas (storage 45)
- [x] 2.2 Moto g84: el gráfico con los datos reales de hoy, en claro y oscuro — 2026-12-20 15:28, en oscuro y en claro: la noche baja (44–60), el día más alto (hasta 113) y en gris desde las 14:31, el último dato que mandó la pulsera
