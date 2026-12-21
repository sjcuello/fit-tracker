## 1. Lectura

- [ ] 1.1 Lector mínimo de CAP (SMN con prefijo `cap:`, INMET sin prefijo) y de los RSS, con fixtures reales
- [ ] 1.2 Punto en polígono y filtro de vigencia (`expires`, `msgType`)
- [ ] 1.3 Elegir la fuente por país; cachear los CAP ya leídos

## 2. App

- [ ] 2.1 `expo-notifications` (con OK de Santiago): una notificación por alerta, reaviso solo si sube la severidad
- [ ] 2.2 Consulta cada 30 min en el segundo plano y en "Actualizar"
- [ ] 2.3 Ajustes: alertas vigentes, estado de la fuente ("no disponible" si falla) y crédito SMN/INMET

## 3. Verificación

- [ ] 3.1 lint, typecheck, tests
- [ ] 3.2 En el teléfono: con una alerta vigente real en Córdoba (o el fixture inyectado en desarrollo), llega una sola notificación
- [ ] 3.3 Registrar en `third-party.md`
