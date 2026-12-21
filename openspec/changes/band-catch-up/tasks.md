## 1. Implementación

- [x] 1.1 `readBand` con recuperación, con pruebas
- [x] 1.2 Conexión compartida en `apps/mobile/band.ts`, una a la vez
- [x] 1.3 Botón "Actualizar": lee y envía

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck` y `pnpm test` (167/167)
- [x] 2.2 Moto g84: lectura sin escanear, repetida, sin API y superpuesta; mismos minutos en el teléfono y PostgreSQL
- [ ] 2.3 Recuperar más de un día con la pulsera real (cubierto solo con una pulsera simulada). **Después del despliegue**, junto con la prueba de 24 h
