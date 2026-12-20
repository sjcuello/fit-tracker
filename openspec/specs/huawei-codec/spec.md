# huawei-codec Specification

## Purpose
Codificar y decodificar los mensajes del protocolo Huawei LPv2 que viajan por las características GATT FE01/FE02, de forma determinista, sin dependencias de plataforma y tolerante a datos malformados.

## Requirements

### Requirement: Framing con CRC

El codec SHALL serializar un mensaje (servicio, comando, payload) como `0x5A | longitud u16 BE | 0x00 | servicio | comando | payload | CRC-16/XMODEM u16 BE`, donde la longitud cuenta desde el byte `0x00` hasta el final del payload y el CRC cubre desde `0x5A` hasta el final del payload. La salida MUST ser byte a byte idéntica a la de Gadgetbridge para la misma entrada.

#### Scenario: Trama sin cifrar idéntica a Gadgetbridge
- **WHEN** se serializa servicio 0x01, comando 0x02, TLV {0x03: 0x05060708} sin cifrado ni slices
- **THEN** la salida es `5A 00 09 00 01 02 03 04 05 06 07 08 A4 F0`

#### Scenario: CRC inválido
- **WHEN** se decodifica una trama cuyo CRC no coincide
- **THEN** se rechaza con un error de checksum y no se entrega ningún mensaje

### Requirement: Slices

Cuando el payload más servicio y comando no entra en el tamaño de slice negociado, el codec SHALL partirlo en slices `0x01` (primero, lleva servicio y comando), `0x02` (intermedios) y `0x03` (último), cada uno con un byte contador y su CRC. Al decodificar, MUST reensamblar los slices en orden y entregar un único mensaje al recibir el slice `0x03`.

#### Scenario: Serialización en slices idéntica a Gadgetbridge
- **WHEN** se serializa servicio 0x01, comando 0x02, TLV de cuatro enteros en cero con tamaño de slice 0x10
- **THEN** se producen exactamente los tres slices del vector de Gadgetbridge

#### Scenario: Slice fuera de orden
- **WHEN** llega un slice `0x02` o `0x03` sin un slice `0x01` previo
- **THEN** se rechaza con un error y el estado de reensamblado se descarta

### Requirement: Reensamblado de notificaciones

El decodificador SHALL aceptar los bytes en fragmentos arbitrarios, tal como llegan en las notificaciones BLE: una trama partida en varias notificaciones se entrega cuando está completa, y varias tramas en una notificación se entregan todas, en orden. El tamaño acumulado MUST estar acotado para que un flujo malformado no crezca sin límite.

#### Scenario: Trama partida en dos notificaciones
- **WHEN** una trama válida llega dividida en dos fragmentos
- **THEN** el primer fragmento no produce mensajes y el segundo produce el mensaje completo

#### Scenario: Dos tramas en una notificación
- **WHEN** un fragmento contiene dos tramas válidas consecutivas
- **THEN** se entregan los dos mensajes en orden

#### Scenario: Magic inválido
- **WHEN** un fragmento no empieza con `0x5A` y no hay una trama parcial pendiente
- **THEN** se rechaza con un error de magic y el búfer se descarta

### Requirement: TLV con longitud VarInt

El payload SHALL interpretarse como una secuencia ordenada de entradas `tag (1 byte) | longitud VarInt (7 bits por byte, bit 0x80 de continuación, el más significativo primero) | valor`, admitiendo tags repetidos. Un TLV cuya longitud declarada excede los bytes disponibles, o cuyo VarInt está truncado, MUST rechazarse con error, sin lecturas fuera de rango. Un byte `0x00` final suelto se ignora. Los payloads de transferencia de archivos (servicio/comando 0x0A/0x05, 0x28/0x06, 0x2C/0x05, 0x1C/0x05) SHALL entregarse como bytes crudos, sin interpretar como TLV.

#### Scenario: VarInt de dos bytes
- **WHEN** se codifica la longitud 460
- **THEN** el resultado es `83 4C`, y al decodificar `83 4C` se obtiene 460 con tamaño 2

#### Scenario: TLV malformado
- **WHEN** se decodifica `01 01` (longitud 1 sin valor)
- **THEN** se rechaza con un error de TLV malformado

#### Scenario: Tag ausente
- **WHEN** se consulta un tag que no está en el TLV
- **THEN** el resultado es "ausente" (no un valor por defecto como 0)

### Requirement: Cifrado de payload

Cuando la sesión está cifrada, el payload TLV SHALL reemplazarse por `{0x7C: 0x01, 0x7D: IV, 0x7E: ciphertext}`. El algoritmo es AES-GCM con tag de 128 bits si el método de cifrado negociado es 1 o el `deviceSupportType` es 4, y AES-CBC con padding PKCS#7 en otro caso. El IV SHALL ser 16 bytes aleatorios si `deviceSupportType` es 4, y en otro caso 12 bytes aleatorios seguidos de un contador u32 BE que se incrementa en cada mensaje y vuelve a 1 después de 0xFFFFFFFF. Al decodificar, un TLV con `0x7C = 0x01` y clave disponible MUST descifrarse; si falla la autenticación o el padding, se rechaza con error. Las primitivas criptográficas MUST provenir de una implementación auditada inyectada, nunca de una implementación propia.

#### Scenario: AES-CBC idéntico a Gadgetbridge
- **WHEN** se cifra el TLV {0x01: CA FE} con clave e IV en cero, en modo CBC
- **THEN** el ciphertext es `0E A0 01 BB 1E DA CB 09 83 20 40 7D 97 1B F6 D0`

#### Scenario: AES-GCM ida y vuelta
- **WHEN** se cifra un TLV en modo GCM y se descifra con la misma clave
- **THEN** se obtiene el TLV original

#### Scenario: GCM con ciphertext alterado
- **WHEN** se descifra un payload GCM con un byte del ciphertext modificado
- **THEN** se rechaza con un error de cifrado

#### Scenario: Contador del IV al máximo
- **WHEN** el contador vale 0xFFFFFFFF y se genera el siguiente IV
- **THEN** los últimos 4 bytes del IV son `00 00 00 01`
