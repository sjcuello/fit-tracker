## 1. Primitivas

- [x] 1.1 AAD opcional en `AesCipher` / `webCryptoCipher`; verificar ida y vuelta GCM con AAD y rechazo con AAD distinto
- [x] 1.2 `HashFunctions` + `webCryptoHashes` (SHA-256, HMAC-SHA256, HKDF-SHA256); verificar con vectores de RFC 4231 (HMAC) y RFC 5869 (HKDF)

## 2. Paquetes de enlace

- [x] 2.1 LinkParams (pedido y respuesta); verificar los vectores de `TestDeviceConfig` (pedido, respuesta y respuesta sin `0x05`)
- [x] 2.2 SecurityNegotiation (pedido según `authMode`/`encryptMethod`, `authType` de la respuesta) y elección del camino; verificar tablas de casos
- [x] 2.3 PinCode (pedido y descifrado por versión de auth); verificar ida y vuelta CBC y GCM con el secreto de digest correspondiente

## 3. HiChain

- [x] 3.1 Máquina de pasos opCode 1 y 2 (JSON, TLV, derivaciones, verificaciones); verificar contra un simulador de pulsera: emparejamiento, reconexión, token equivocado, `errorCode`, paso inesperado
- [x] 3.2 `authenticate()` sobre `AuthExchange`; verificar flujo completo de emparejamiento y reconexión contra el simulador, y que los errores no contienen secretos

## 4. Cierre

- [x] 4.1 `pnpm --filter @fit-tracker/protocols typecheck` y `test` en verde, con la salida real reportada
- [x] 4.2 HiChain contra la Band 10: replay local de la sesión de BHS del 2026-12-19 (band-s1, 5.0.0.167): las 10 tramas del handshake byte a byte idénticas y la misma clave de sesión final. Transcripción descartada (reconstruye PIN y token); en el repo quedan solo vectores no secretos (`__fixtures__/band10-capture.ts`)
- [x] 4.3 Actualizar `docs/PROGRESS.md` y `docs/REUSE_MATRIX.md` (fila de auth)
