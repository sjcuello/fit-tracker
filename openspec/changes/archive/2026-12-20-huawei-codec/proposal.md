## Why

Toda comunicación con la Band 10 pasa por el protocolo Huawei LPv2 (tramas, CRC, TLV y cifrado). Es la base de la Fase 0/2 (maestro §5.3, §15) y se puede portar y verificar **sin hardware** usando los vectores de los tests de Gadgetbridge, mientras las pruebas físicas esperan.

## What Changes

- Nuevo paquete `packages/protocols` (TypeScript puro, sin React Native ni Node en runtime) con el codec Huawei: CRC-16/XMODEM, VarInt, TLV, cifrado AES-CBC/AES-GCM de payloads (tags 0x7C/0x7D/0x7E), framing sin slices y con slices, y reensamblado de notificaciones BLE.
- El cifrado se recibe como dependencia inyectada (WebCrypto en Node/tests; módulo nativo en RN más adelante).
- Paquete licenciado **AGPL-3.0-or-later** como obra derivada de Gadgetbridge (ADR 0001), con atribución por archivo.
- Fuera de alcance: autenticación (HiChain), catálogo de comandos y parsers de datos. Son changes posteriores.

Reutilización: filas "Framing + CRC16", "TLV + VarInt", "Cifrado AES-GCM / CBC" y "MTU / slicing" de `docs/REUSE_MATRIX.md` (GB `b7bbf2c3b`). Código nuevo solo para el reensamblado robusto (GB no valida el orden de slices) y la inyección del cifrado (GB usa `javax.crypto`).

Hardware: no requiere la pulsera. Sin captura propia, **AES-GCM queda verificado solo por ida y vuelta**: GB no trae vectores GCM y la Band 10 usa GCM según Huawhoop. Queda `unverified` contra el dispositivo hasta la primera captura (Fase 0, paso 7 de `docs/PROGRESS.md`).

## Capabilities

### New Capabilities

- `huawei-codec`: codificación y decodificación de tramas del protocolo Huawei LPv2 (framing, slices, CRC, TLV, cifrado de payload).

### Modified Capabilities

(ninguna)

## Impact

- Nuevo: `packages/protocols/` (dev deps: `typescript`, `@types/node`; sin dependencias de runtime).
- Tests con `node --test` (Node 24, type stripping nativo), sin framework adicional.
- Primer paquete del workspace; no afecta contratos existentes (no hay).
