## 1. Paquetes

- [x] 1.1 SupportedServices (pedido y respuesta); verificar los vectores `testSupportedServicesRequest/Response` y la respuesta sin `0x02`
- [x] 1.2 SupportedCommands (lotes y bitmap); verificar `testSupportedCommandsRequest/Response`, los lotes con `sliceSize` chico y el bitmap fuera de rango
- [x] 1.3 ExpandCapability, ProductInfo y BatteryLevel; verificar `testProductInformationResponse`, los dos vectores de batería y `hasExpandCapability` en bordes

## 2. Flujo

- [x] 2.1 `discoverCapabilities()` sobre `AuthExchange`; verificar contra una pulsera simulada que encadena los pasos y que solo envía comandos de lectura

## 3. Cierre

- [x] 3.1 `pnpm typecheck` y `pnpm test` en verde, con la salida real reportada
- [x] 3.2 Documentar el mapa de comandos de la Band 10 observado por BHS en `docs/DEVICE_CAPABILITIES.md` y actualizar `docs/PROGRESS.md` y `docs/REUSE_MATRIX.md`
- [x] 3.3 Captura propia (2026-12-20, diagnóstico "Reconectar"): la lista de comandos decodificada por nuestro codec coincide con la de BHS servicio por servicio; ExpandCapability crudo (33 bytes) y bits 143/199 en `DEVICE_CAPABILITIES.md`. Sin identificadores
