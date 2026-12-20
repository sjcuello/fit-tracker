## Why

Sin autenticación la Band 10 no responde ningún comando cifrado: es el paso previo a la primera lectura (gate de Fase 0, paso 7 de `docs/PROGRESS.md`) y a toda la Fase 2 (maestro §5.3). La lógica se puede portar y probar **sin hardware** sobre el codec ya portado (`huawei-codec`), contra un simulador de la pulsera escrito a partir del mismo código fuente.

## What Changes

- Paquetes de autenticación en `packages/protocols`: LinkParams (`0x01/0x01`), SecurityNegotiation (`0x01/0x33`), PinCode (`0x01/0x2C`) y HiChain clásico (`0x01/0x28`, opCode 1 = emparejar, opCode 2 = reconectar).
- Un flujo `authenticate()` que decide el camino igual que GB (`deviceSupportType` → `authMode` → `authType`) y conversa con la pulsera a través de un **puerto de intercambio** (`AuthExchange`) que implementará el transporte BLE de cada plataforma (ADR 0003).
- Primitivas de hash inyectadas (`HashFunctions`: SHA-256, HMAC-SHA256, HKDF-SHA256) con implementación WebCrypto; `AesCipher` admite AAD (HiChain usa GCM con AAD).
- Aleatoriedad criptográfica en semillas y nonces (GB usa `java.util.Random`, que no lo es).
- Fuera de alcance: HiChainLite y modo normal (la Band 10 no los usa: `deviceSupportType` HiChain), PAKE de Honor, descubrimiento de capacidades (`0x01/0x02`, `0x01/0x03`, `0x01/0x37`), envío de la cuenta Huawei y toda escritura de configuración post-auth. Son changes posteriores.

Reutilización: fila "Auth / HiChain" de `docs/REUSE_MATRIX.md` (GB `b7bbf2c3b`: `DeviceConfig.LinkParams/SecurityNegotiation/PinCode/HiChain`, `GetHiChainRequest`, `HuaweiSupportProvider.initializeDevice*`, `HuaweiCrypto.decryptPinCode`, `CryptoUtils`). Código nuevo solo para el puerto de intercambio y el simulador de pruebas.

Hardware: no requiere la pulsera. GB no trae vectores de HiChain ni de SecurityNegotiation: **la compatibilidad de cable de HiChain queda `unverified`** (solo coherencia contra el simulador) hasta una captura propia redacted. El handshake no escribe configuración en la pulsera, pero emparejar (opCode 1) crea un vínculo de confianza nuevo: correrlo contra la Band 10 real requiere aprobación explícita (constitución, restricción de escrituras).

## Capabilities

### New Capabilities

- `huawei-auth`: negociación de enlace y autenticación HiChain con la pulsera, hasta obtener la clave de sesión que usa el codec.

### Modified Capabilities

(ninguna; `huawei-codec` gana un parámetro opcional de AAD en `AesCipher` sin cambiar su comportamiento)

## Impact

- `packages/protocols/src/huawei/`: nuevos `auth.ts`, `hichain.ts`, `hashes.ts`; `webcrypto.ts` y `crypto.ts` ganan AAD.
- Secretos nuevos a custodiar por la app (no por este paquete): `authToken` (largo plazo, uno por pulsera) y el identificador local (`deviceUuid`). Van a almacenamiento seguro de plataforma (Keystore en Android), nunca a logs, repo ni `.env`.
- Sin dependencias nuevas.
