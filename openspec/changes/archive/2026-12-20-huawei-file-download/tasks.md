## 1. Enlace

- [x] 1.1 `HuaweiLink.send()`, `onUnsolicited()` como suscripción y `encrypt: false` por petición
- [x] 1.2 `decodeMessage` descifra payloads crudos dentro de un TLV cifrado

## 2. Descarga

- [x] 2.1 Paquetes `0x2C` (init, info, bloque, chunk, cierre) y `downloadFile()`
- [x] 2.2 Tests con pulsera simulada: varios bloques y chunks cifrados en notificaciones de 20 bytes, `noEncrypt`, archivo vacío, estado de error, offset fuera de orden, timeout

## 3. Cierre

- [x] 3.1 `pnpm typecheck` y `pnpm test` en verde (102/102)
- [x] 3.2 Actualizar `docs/PROGRESS.md` y `docs/REUSE_MATRIX.md`
- [x] 3.3 Descarga de `sequence_data/SLEEP_DETAILS` contra la Band 10: el 2026-12-19 (pulsera recién reseteada) el init respondió `144001`; el 2026-12-20, después de una noche de uso, descargó la noche y la app la guardó y la envió (24 tramos)
