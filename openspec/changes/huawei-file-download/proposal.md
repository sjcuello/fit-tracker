## Why

El resumen de sueño de la Band 10 (etapas, HRV, SpO2, score: diccionario `SLEEP_DETAILS`, clase 700013) no viaja por comandos sino como archivo `sequence_data` del servicio `0x2C`. Huawhoop lo confirmó en la Band 10 (`FINDINGS.md`). Sin descarga de archivos no hay sueño ni HRV.

## What Changes

- Descarga por `0x2C` ("new sync") en `packages/protocols`: init (`0x01`), info (`0x03`), pedidos de bloque (`0x04`), chunks (`0x05`, crudos y posiblemente cifrados) y cierre (`0x06`).
- `HuaweiLink`: `send()` (escribir sin esperar respuesta), `onUnsolicited()` como suscripción y `encrypt: false` por petición (`noEncrypt` de `0x2C/0x03`).
- `decodeMessage` descifra los payloads crudos que llegan dentro de un TLV cifrado, como `FileDownloadService2C.BlockResponse`.
- Solo lecturas. Fuera de alcance: servicio viejo `0x0A`, archivos que empuja la pulsera (`0x2C/0x07`, hash `0x02`), segundo canal (Watch 4) y el parser del archivo de sueño (change aparte).

Reutilización: GB `b7bbf2c3b` `FileDownloadService2C`, `HuaweiFileDownloadManager`, `GetFile*Request`. Huawhoop solo como documentación de hechos (estado `0x7F` junto a los metadatos).

Hardware: no requiere la pulsera. Sin vectores upstream: verificado con una pulsera simulada; contra la Band 10 queda `unverified`.

## Capabilities

### New Capabilities

- `huawei-file-download`: descarga de archivos de la pulsera por el servicio `0x2C`.

### Modified Capabilities

(ninguna)

## Impact

- `packages/protocols/src/huawei/`: nuevo `file-download.ts` y su test; cambios en `link.ts`, `message.ts`, `crypto.ts`, `auth.ts` (`encrypt?`), `errors.ts` (`FILE_DOWNLOAD`).
- Sin dependencias nuevas.
