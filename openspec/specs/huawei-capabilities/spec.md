# huawei-capabilities Specification

## Purpose
Descubrir qué servicios, comandos y capacidades extendidas soporta la pulsera, y leer su información de producto y batería, sin escribir nada en ella, para que la app solo pida lo que la pulsera declara soportar.

## Requirements

### Requirement: Servicios soportados

El sistema SHALL pedir SupportedServices (`0x01/0x02`) con la lista de servicios conocidos de Gadgetbridge en el tag `0x01` y SHALL interpretar el tag `0x02` de la respuesta como un byte por servicio pedido (1 = soportado), agregando siempre el servicio `0x01`.

#### Scenario: Vector de Gadgetbridge
- **WHEN** se decodifica la respuesta cifrada del vector `testSupportedServicesResponse`
- **THEN** el bitmap es el esperado por Gadgetbridge y los servicios activos son los que marca con 1

#### Scenario: Respuesta sin bitmap
- **WHEN** la respuesta no trae el tag `0x02`
- **THEN** se rechaza con un error

### Requirement: Comandos por servicio

Para cada servicio soportado con tabla conocida, el sistema SHALL pedir SupportedCommands (`0x01/0x03`) con contenedor `0x81` y pares `0x02` servicio / `0x03` comandos, partiendo en varios pedidos cuando no entren en `sliceSize - 32` redondeado a múltiplo de 16 menos 4 (regla de Gadgetbridge), y SHALL decodificar cada par `0x02` / `0x04` como bitmap sobre la tabla de comandos del servicio.

#### Scenario: Pedido idéntico a Gadgetbridge
- **WHEN** se serializa el pedido para los servicios 0x01, 0x02 y 0x04 con la clave y el IV en cero
- **THEN** la trama es la del vector `testSupportedCommandsRequest`

#### Scenario: Bitmap más largo que la tabla
- **WHEN** un bitmap de comandos tiene más entradas que la tabla del servicio
- **THEN** se rechaza con un error en lugar de leer fuera de rango

### Requirement: Capacidades extendidas

Si el servicio `0x01` soporta el comando `0x37`, el sistema SHALL pedir ExpandCapability y exponer el bitmap; la capacidad `n` está activa cuando el bit `n % 8` del byte `n / 8` vale 1. Una capacidad fuera del bitmap MUST considerarse no soportada.

#### Scenario: Capacidad fuera de rango
- **WHEN** se consulta una capacidad mayor que el largo del bitmap en bits
- **THEN** el resultado es "no soportada"

### Requirement: Producto y batería

El sistema SHALL leer ProductInfo (`0x01/0x07`: versión de hardware y software, serie, modelo, paquete, nombre) y BatteryLevel (`0x01/0x08`), aceptando una respuesta de batería sin el tag `0x01` (Band 10) con solo los niveles del tag `0x02`. El número de serie MUST NOT registrarse en logs.

#### Scenario: Batería de un solo nivel
- **WHEN** se decodifica el vector `testBatteryLevelResponseSingleLevel`
- **THEN** el nivel es 0x50

#### Scenario: Batería solo con niveles múltiples
- **WHEN** se decodifica el vector `testBatteryLevelResponseMultiLevelOnly`
- **THEN** no hay nivel único y los niveles múltiples son `64 63`

### Requirement: Descubrimiento sin escrituras

`discoverCapabilities()` SHALL encadenar servicios → comandos (en lotes) → capacidades extendidas (si corresponde) y MUST enviar solo los comandos de lectura de este change.

#### Scenario: Flujo completo
- **WHEN** una pulsera simulada declara los servicios 0x01, 0x07 y 0x08 y el comando `0x01/0x37`
- **THEN** el resultado trae sus comandos, el bitmap extendido, y los únicos comandos enviados son `0x02`, `0x03` y `0x37` del servicio `0x01`
