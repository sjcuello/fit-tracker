## 1. Implementación

- [x] 1.1 Migración `0008_device_unpaired.sql` (aplicada en desarrollo con OK de Santiago, con backup previo)
- [x] 1.2 Contrato y `PATCH` con `paired`; prueba de integración (primera fecha, lotes siguen entrando, 400, A vs B)
- [x] 1.3 App: avisa al desvincular y al vincular (sin cuenta o sin conexión, solo registro)
- [x] 1.4 Web: apodo y "(desvinculada)" en el selector, con prueba

## 2. Verificación

- [x] 2.1 lint, typecheck, tests (web 25) e integración (77)
- [x] 2.2 Web con Playwright: una pulsera simulada de Alice con apodo y desvinculada se vio "Pulsera de prueba (desvinculada)"; después se dejó como estaba
- [x] 2.3 En el teléfono, con OK de Santiago (21/12): al desvincular, el dispositivo real quedó con `unpaired_at` 11:35:49 en PostgreSQL. Antes se envió todo lo pendiente ("Al día") y se hizo una copia de la base
