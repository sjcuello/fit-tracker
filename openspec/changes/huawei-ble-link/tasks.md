## 1. Enlace

- [x] 1.1 Puerto `BleTransport` y `HuaweiLink` implementando `AuthExchange`
- [x] 1.2 Tests con transporte falso: respuesta partida, una petición en vuelo, timeout + respuesta tardía, trama corrupta, cifrado, cierre

## 2. Cierre

- [x] 2.1 `pnpm typecheck` y `pnpm test` en verde (95/95)
- [x] 2.2 Actualizar `docs/PROGRESS.md`
- [x] 2.3 Adaptador nativo Android de `BleTransport` (ADR 0004, `apps/mobile/modules/huawei-ble`) y pantalla de diagnóstico (scan, conexión, LinkParams)
- [x] 2.4 Conexión y LinkParams contra la Band 10 con nuestro código (2026-12-19, BHS cerrada): MTU 247, LinkParams igual a la captura
- [x] 2.5 Cripto nativa (`AesCipher`, `HashFunctions`, `RandomBytes`) sobre JCA; autoprueba OK en el moto g84
- [x] 2.6 Vincular / Reconectar en la pantalla de diagnóstico, con `deviceUuid` y `authToken` en almacenamiento cifrado por el Keystore
- [ ] 2.7 **unverified** — bind y reconexión contra la Band 10: pendiente el reset manual de la pulsera y la aceptación en ella
