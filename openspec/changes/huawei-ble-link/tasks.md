## 1. Enlace

- [x] 1.1 Puerto `BleTransport` y `HuaweiLink` implementando `AuthExchange`
- [x] 1.2 Tests con transporte falso: respuesta partida, una petición en vuelo, timeout + respuesta tardía, trama corrupta, cifrado, cierre

## 2. Cierre

- [x] 2.1 `pnpm typecheck` y `pnpm test` en verde (95/95)
- [x] 2.2 Actualizar `docs/PROGRESS.md`
- [x] 2.3 Adaptador nativo Android de `BleTransport` (ADR 0004, `apps/mobile/modules/huawei-ble`) y pantalla de diagnóstico (scan, conexión, LinkParams)
- [ ] 2.4 **blocked/unverified** — handshake y lecturas contra la Band 10 con nuestro código: requiere 2.3 y hardware
