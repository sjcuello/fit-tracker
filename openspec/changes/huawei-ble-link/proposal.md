## Why

Todo lo portado (autenticación, capacidades, pasos/FC) habla con la pulsera a través de `AuthExchange`, pero nada implementa ese puerto sobre BLE. Sin eso no se puede probar nuestro código contra la Band 10. ADR 0003 pide que lo dependiente de plataforma (el transporte BLE) quede detrás de un puerto, con el adaptador Android primero.

## What Changes

- Puerto `BleTransport` en `packages/protocols` (escribir una trama, recibir notificaciones en orden): lo implementa cada plataforma.
- `HuaweiLink`: implementa `AuthExchange` sobre `BleTransport`. Arma las tramas (con o sin slices), una sola petición en vuelo, reensambla las notificaciones, empareja la respuesta por servicio/comando, aplica el timeout y, una vez fijada la sesión, cifra las peticiones y descifra las respuestas. Lo no esperado va a `onUnsolicited`.
- Fuera de alcance de este change: el adaptador nativo Android (GATT `FE86`/`FE01`/`FE02`, MTU, permisos), que necesita la app RN y dependencias nuevas a aprobar; reconexión; respuestas de varias partes.

Reutilización: bucle petición/respuesta de Gadgetbridge (`HuaweiSupportProvider`, `requests/Request.java`, `b7bbf2c3b`) sobre el codec ya portado.

Hardware: no requiere la pulsera. Contra la Band 10 queda `unverified` hasta tener el adaptador Android.

## Capabilities

### New Capabilities

- `huawei-ble-link`: intercambio petición/respuesta con la pulsera sobre un transporte BLE abstracto.

### Modified Capabilities

(ninguna)

## Impact

- `packages/protocols/src/huawei/`: nuevo `link.ts` y su test; códigos de error `TIMEOUT` y `LINK_CLOSED`.
- Sin dependencias nuevas.
