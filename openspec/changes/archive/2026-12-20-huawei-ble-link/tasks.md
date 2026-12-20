## 1. Enlace

- [x] 1.1 Puerto `BleTransport` y `HuaweiLink` implementando `AuthExchange`
- [x] 1.2 Tests con transporte falso: respuesta partida, una petición en vuelo, timeout + respuesta tardía, trama corrupta, cifrado, cierre
- [x] 1.3 Integración: `authenticate()` sobre `HuaweiLink` con la pulsera simulada a nivel de tramas (notificaciones de 20 bytes): bind + reconexión, ninguna escritura supera el slice, handshake en claro y cifrado después

## 2. Cierre

- [x] 2.1 `pnpm typecheck` y `pnpm test` en verde (96/96)
- [x] 2.2 Actualizar `docs/PROGRESS.md`
- [x] 2.3 Adaptador nativo Android de `BleTransport` (ADR 0004, `apps/mobile/modules/huawei-ble`) y pantalla de diagnóstico (scan, conexión, LinkParams)
- [x] 2.4 Conexión y LinkParams contra la Band 10 con nuestro código (2026-12-19, BHS cerrada): MTU 247, LinkParams igual a la captura
- [x] 2.5 Cripto nativa (`AesCipher`, `HashFunctions`, `RandomBytes`) sobre JCA; autoprueba OK en el moto g84
- [x] 2.6 Vincular / Reconectar en la pantalla de diagnóstico, con `deviceUuid` y `authToken` en almacenamiento cifrado por el Keystore
- [x] 2.7 Bind y reconexión contra la Band 10 con nuestro código (2026-12-19): bind en 10 s, reconexión con token en 2 s, lecturas cifradas OK
