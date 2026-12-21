## 1. Protocolo

- [x] 1.1 Pedidos: hora, cuenta extendida, ajustes relacionados, acuerdos, capacidades inversas, estado de configuración, estado de uso y de conexión
- [x] 1.2 `setupDevice` con los gates de GB, sin cortar ante un paso rechazado
- [x] 1.3 Tests: codificación del huso, acuerdos, orden, gates, rechazos y fallos

## 2. App y hardware

- [x] 2.1 Botón "Configuración inicial" con confirmación
- [x] 2.2 Band 10 (23:07): los 7 pasos con respuesta dieron `ok` y `0x01/0x3E` se envió; la pulsera siguió en la pantalla de enlazar
- [x] 2.3 Band 10 (23:12): con la lectura de información de producto al principio (como GB), la pulsera muestra la esfera y el historial ya trae minutos. Sin aislar si fue `0x07` o la segunda corrida
- [x] 2.5 Pasos y FC reales comparados con la pantalla de la pulsera (2026-12-20): coinciden (5.570 pasos; 72 lpm), ver `huawei-steps-heart-rate` 3.3
- [x] 2.4 Perfil de usuario (altura, peso, año de nacimiento, sexo): decidido el 2026-12-20 guardarlo solo en la cuenta, sin escribirlo en la pulsera; hecho en el change `user-profile`

## 3. Cierre

- [x] 3.1 `pnpm -r typecheck` y `pnpm -r test` en verde
- [x] 3.2 Actualizar `docs/PROGRESS.md` y `docs/DEVICE_CAPABILITIES.md`
