## 1. Paquete

- [x] 1.1 Crear `packages/protocols` (package.json AGPL-3.0-or-later, tsconfig strict con `erasableSyntaxOnly`, LICENSE de GB) y verificar que `pnpm install` lo reconoce como workspace

## 2. Codec

- [x] 2.1 CRC-16/XMODEM y VarInt; verificar con los vectores de `TestVarInt` y los CRC de las tramas de `TestHuaweiPacket` (`pnpm --filter @fit-tracker/protocols test`)
- [x] 2.2 TLV (parse/serialize/lectura); verificar con los vectores de `TestHuaweiTLV`, incluidos malformado y offset/longitud
- [x] 2.3 Cifrado (CBC/GCM vía WebCrypto, generación de IV con contador); verificar el vector CBC de `TestHuaweiTLV.testEncrypt/testDecrypt`, la ida y vuelta GCM, el rechazo de GCM alterado y el contador al máximo
- [x] 2.4 Framing y slices (serialización); verificar los vectores sin cifrar, cifrado y en slices de `TestHuaweiPacket`
- [x] 2.5 Reensamblador; verificar trama partida, dos tramas juntas, magic inválido, CRC inválido, slice fuera de orden, límite de tamaño y payload crudo 0x2C/0x05
- [x] 2.6 Ida y vuelta: toda trama sin cifrar de los vectores de GB se decodifica y se vuelve a serializar idéntica

## 3. Cierre

- [x] 3.1 `pnpm --filter @fit-tracker/protocols typecheck` y `test` en verde, con la salida real reportada
- [x] 3.2 GCM contra la Band 10 (2026-12-20): LinkParams da `deviceSupportType 4` y `encryptMethod 0`, así que la sesión usa AES-GCM con IV de 16 bytes, y cada lectura real descifra y verifica el tag. Sin vector en el repo: con datos reales expondría la clave de sesión. La prueba de autenticación usa ahora los valores reales y otra cubre `encryptMethod 1`
- [x] 3.3 Actualizar `docs/PROGRESS.md`, `docs/REUSE_MATRIX.md` (decisión "portado" en las filas del codec) y el estado del ADR 0001
