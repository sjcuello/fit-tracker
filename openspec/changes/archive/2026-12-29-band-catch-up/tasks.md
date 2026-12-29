## 1. Implementación

- [x] 1.1 `readBand` con recuperación, con pruebas
- [x] 1.2 Conexión compartida en `apps/mobile/band.ts`, una a la vez
- [x] 1.3 Botón "Actualizar": lee y envía

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck` y `pnpm test` (167/167)
- [x] 2.2 Moto g84: lectura sin escanear, repetida, sin API y superpuesta; mismos minutos en el teléfono y PostgreSQL
- [x] 2.3 Recuperar más de un día con la pulsera real (cubierto solo con una pulsera simulada). **Después del despliegue**, junto con la prueba de 24 h. Hecho con la pulsera real: sin leer del 24/12 11:22 al 25/12 20:34 (33 h); las lecturas de 20:34 y 20:35 trajeron los minutos desde el 24/12 11:23 hasta el 25/12 20:33 (dos días de calendario, consulta a Railway del 2026-12-29)
