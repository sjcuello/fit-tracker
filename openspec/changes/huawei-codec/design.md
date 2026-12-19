## Context

Port del codec de Gadgetbridge (`b7bbf2c3b`): `HuaweiPacket.java` (framing, slices, CRC), `HuaweiTLV.java` (TLV, VarInt, envoltura de cifrado), `HuaweiCrypto.java` y `CryptoUtils.java` (AES, IV), `CheckSums.getCRC16`. Decisión de portar y licencia: ADR 0001. Requisitos: `specs/huawei-codec/spec.md`.

## Goals / Non-Goals

**Goals:** salida byte a byte idéntica a GB en todos sus vectores; decodificación que nunca lee fuera de rango; ejecutable en Node (tests) y luego en React Native sin cambios.

**Non-Goals:** auth/HiChain, catálogo de comandos, parsers de datos, transporte BLE, manejo de MTU de escritura (el transporte trocea por MTU; el codec solo produce slices).

## Decisions

- **TypeScript puro, sin dependencias de runtime.** `Uint8Array`/`DataView` en lugar de `ByteBuffer`. Descartado: `Buffer` de Node (no existe en RN).
- **Cifrado inyectado (`AesCipher`)**, con una implementación WebCrypto (`crypto.subtle`) para Node y tests. RN no trae WebCrypto: se inyectará un módulo nativo (o un polyfill auditado) cuando exista la app. Descartado: implementar AES en JS (prohibido por la constitución) o depender de un paquete de cripto ahora (YAGNI hasta elegir el stack RN, ADR pendiente).
- **Aleatoriedad inyectada** (`randomBytes`) para que los tests de IV sean deterministas; por defecto `crypto.getRandomValues`.
- **Funciones + un reensamblador con estado**, no una jerarquía de clases de paquetes como GB: el codec no conoce tipos de mensaje; el catálogo vendrá en otro change.
- **TLV como lista ordenada de entradas** (admite tags repetidos, como GB). La lectura devuelve `undefined` si el tag falta (ausente ≠ 0).
- **Divergencias deliberadas respecto de GB** (más estrictas, mismas salidas para entradas válidas):
  - Slices `0x02/0x03` sin `0x01` previo → error (GB los concatena y usaría bytes de datos como servicio/comando).
  - VarInt: el tamaño se cuenta por bytes consumidos (GB lo recalcula reencodificando, lo que mide mal codificaciones no canónicas); truncado o de más de 4 bytes → error.
  - Límite de tamaño del mensaje reensamblado (1 MiB por defecto, configurable).
  - Tag `0x7C` presente sin clave → error explícito en lugar de devolver el TLV cifrado como si fuera texto plano.
  - Contador del IV: después de `0xFFFFFFFF` vuelve a 1, que es la intención de GB. En GB, `ENCRYPTION_COUNTER_MAX = 0xFFFFFFFF` es un literal `int` (= -1 como `long`), así que la comparación nunca se cumple y en la práctica vuelve a 0. Inalcanzable en uso real.
- **Tests con `node --test`** sobre `.ts` (type stripping de Node 24): sin Jest/Vitest. Requiere sintaxis TS borrable (`erasableSyntaxOnly`) e imports con extensión `.ts`.

## Risks / Trade-offs

- [GB no tiene vectores AES-GCM y la Band 10 usa GCM] → ida y vuelta + rechazo de ciphertext alterado ahora; vector real desde la primera captura propia redacted.
- [Imports `.ts` y Metro (RN)] → se valida al crear la app (Fase 1); si Metro no los resuelve, se agrega un build del paquete.
- [Obra derivada AGPL] → licencia del paquete y atribución por archivo (ADR 0001).
