## Context

Port de `DeviceConfig.SupportedServices/SupportedCommands/ExpandCapability/ProductInfo/BatteryLevel`, `GetSupportedServicesRequest`, `GetSupportedCommandsRequest` y `HuaweiState.supportsExpandCapability` de Gadgetbridge (`b7bbf2c3b`). Corre después de `huawei-auth`, con la sesión cifrada ya establecida.

## Goals / Non-Goals

**Goals:** mismas tablas y bitmaps que GB; lectura defensiva de bitmaps; solo lecturas.

**Non-Goals:** inicialización de settings, servicios dinámicos, persistencia del mapa.

## Decisions

- **Mismo puerto que el auth** (`AuthExchange`): el transporte cifra cuando hay sesión. No se agrega otro tipo de intercambio.
- **Tablas de GB copiadas tal cual** (`knownSupportedServices`, `commandsPerService`). Los servicios activos sin tabla se omiten (GB dispararía una excepción por `null`).
- **Lotes de SupportedCommands con la regla de GB** (`sliceSize - 32`, múltiplo de 16, `- 4`, contando el TLV interno): un pedido por lote, en orden.
- **Divergencias deliberadas:** bitmap de comandos más largo que la tabla → error (GB lee fuera de rango); respuesta sin tag `0x02` de servicios → error explícito.
- **ProductInfo** devuelve el serial porque la app lo necesita para identificar la unidad, pero el paquete nunca lo loguea; la app tampoco debe (identificador real, constitución).

## Risks / Trade-offs

- [Tablas de GB vs. firmware de la Band 10] → el mapa observado por BHS el 2026-12-19 queda en `docs/DEVICE_CAPABILITIES.md`; sin bitmaps crudos no se puede convertir en vector. La próxima captura propia debería guardarlos (redactados).
