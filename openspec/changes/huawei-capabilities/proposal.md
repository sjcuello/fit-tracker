## Why

Después de autenticar, la app tiene que saber qué servicios y comandos soporta la pulsera antes de pedir cualquier dato: cada lectura de la Fase 2 se habilita o no según ese mapa (maestro §5.3). Completa además la lectura autenticada del paso 7 de `docs/PROGRESS.md` (modelo, firmware, batería). Se porta y prueba **sin hardware** con los vectores de Gadgetbridge.

## What Changes

- Paquetes de descubrimiento en `packages/protocols`: SupportedServices (`0x01/0x02`), SupportedCommands (`0x01/0x03`, en lotes según el tamaño de slice), ExpandCapability (`0x01/0x37`), ProductInfo (`0x01/0x07`) y BatteryLevel (`0x01/0x08`, tolerando la Band 10 que omite el tag `0x01`).
- Un flujo `discoverCapabilities()` sobre el mismo puerto de intercambio de `huawei-auth` (`AuthExchange`; el transporte cifra con la sesión ya establecida) que devuelve servicios, comandos por servicio y bitmap de capacidades extendidas, más consultas `supportsCommand` / `hasExpandCapability`.
- Solo lecturas: ningún paquete de este change escribe configuración en la pulsera.
- Fuera de alcance: la inicialización completa de GB (hora, idioma, perfil, notificaciones, etc.) y los servicios dinámicos (P2P, archivos). Son changes posteriores.

Reutilización: fila "Descubrimiento de capacidades" de `docs/REUSE_MATRIX.md` (GB `b7bbf2c3b`: `DeviceConfig.SupportedServices/SupportedCommands/ExpandCapability/ProductInfo/BatteryLevel`, `GetSupportedServicesRequest`, `GetSupportedCommandsRequest`, `HuaweiState.supportsExpandCapability`). Sin código nuevo salvo el flujo sobre el puerto.

Hardware: no requiere la pulsera. Los vectores de GB son de otros dispositivos; el mapa de comandos de la Band 10 observado por BHS el 2026-12-19 queda documentado en `docs/DEVICE_CAPABILITIES.md`, pero sin los bitmaps crudos no sirve como vector.

## Capabilities

### New Capabilities

- `huawei-capabilities`: descubrimiento de servicios, comandos y capacidades extendidas de la pulsera, e información de producto y batería.

### Modified Capabilities

(ninguna)

## Impact

- `packages/protocols/src/huawei/`: nuevo `capabilities.ts` y su test.
- Sin dependencias nuevas.
