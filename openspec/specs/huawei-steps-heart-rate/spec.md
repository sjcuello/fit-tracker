# huawei-steps-heart-rate Specification

## Purpose
Leer de la pulsera los registros de actividad por minuto (pasos, calorías, distancia, frecuencia cardíaca, SpO2, FC en reposo) y los totales del día, sin escribir nada y sin perder ni inventar valores.

## Requirements

### Requirement: Cantidad de registros

El sistema SHALL pedir la cantidad de registros de actividad (`0x07/0x0A`) para un rango de tiempo Unix en segundos, con el tag `0x81` vacío y el rango en `0x03`/`0x04` (formato de Gadgetbridge), y SHALL leer la cantidad de `0x81/0x02`.

#### Scenario: Vectores de Gadgetbridge
- **WHEN** se serializa el pedido para el rango `0x01020304`–`0x10203040` con clave e IV en cero
- **THEN** la trama es la del vector `testMessageCountRequest`, y la respuesta del vector se lee como `0x1337`

### Requirement: Registro por minuto

El sistema SHALL decodificar cada registro (`0x07/0x0B`) en minutos con timestamp = timestamp del registro + 60 × offset, leyendo el bitmap 1 (pasos `0x02`, calorías `0x04`, distancia `0x08` en 2 bytes; `0x20` y FC `0x40` en 1 byte; `0x80` indica bitmap 2) y el bitmap 2 (SpO2 `0x01`, FC en reposo `0x02`, 1 byte). Los valores MUST leerse sin signo, los campos no mapeados MUST conservarse, y un minuto malformado MUST marcarse con error sin inventar valores.

#### Scenario: Minutos del vector de Gadgetbridge
- **WHEN** se decodifica el vector `testMessageDataStepResponse`
- **THEN** salen 4 minutos: sin bitmap (error), corto (error), pasos 1 / calorías 2 / distancia 3, y un campo no mapeado

#### Scenario: FC mayor a 127
- **WHEN** un minuto trae FC `0xB4`
- **THEN** la FC es 180, no un valor negativo

#### Scenario: Registro sin número
- **WHEN** la respuesta no trae `0x81/0x02`
- **THEN** se rechaza con un error

### Requirement: Descarga sin bucles

`fetchStepRecords()` SHALL pedir la cantidad y luego cada registro desde el índice 0; si la pulsera devuelve otro número de registro, SHALL continuar desde ese número sin retroceder nunca.

#### Scenario: Pulsera que salta
- **WHEN** la cantidad es 3 y el primer registro devuelto dice ser el 5
- **THEN** no se pide ningún registro más

### Requirement: Totales del día

El sistema SHALL sumar pasos (`0x05`), calorías (`0x06`) y distancia (`0x07`) de cada contenedor `0x83` dentro de `0x81` de la respuesta `0x07/0x03`.

#### Scenario: Dos contenedores
- **WHEN** la respuesta trae dos contenedores con 1000 y 234 pasos
- **THEN** el total es 1234
