## 1. Enlace

- [x] 1.1 Puerto `BleTransport` y `HuaweiLink` implementando `AuthExchange`
- [x] 1.2 Tests con transporte falso: respuesta partida, una petición en vuelo, timeout + respuesta tardía, trama corrupta, cifrado, cierre

## 2. Cierre

- [x] 2.1 `pnpm typecheck` y `pnpm test` en verde (95/95)
- [x] 2.2 Actualizar `docs/PROGRESS.md`
- [ ] 2.3 **blocked** — adaptador nativo Android de `BleTransport`: requiere aprobar stack de la app (ADR) y dependencias
- [ ] 2.4 **blocked/unverified** — handshake y lecturas contra la Band 10 con nuestro código: requiere 2.3 y hardware
