# huawei-file-download Specification

## Purpose
Descargar archivos de la pulsera (sueño, secuencias de diccionario) por el servicio `0x2C` sin escribir nada en ella y sin aceptar archivos incompletos o corruptos.

## Requirements

### Requirement: Descarga por bloques

El sistema SHALL pedir el archivo (`0x2C/0x01`, con la clase de diccionario en `0x0C` para `sequence_data`), leer los parámetros (`0x2C/0x03`), pedir bloques de a lo sumo `maxBlockSize` (`0x2C/0x04`), juntar los chunks `0x2C/0x05` hasta el tamaño anunciado y cerrar con `0x2C/0x06` estado 1.

#### Scenario: Archivo en varios bloques
- **WHEN** la pulsera anuncia 2345 bytes con bloques de 1000 y chunks de 100
- **THEN** se piden los bloques 0–1000, 1000–2000 y 2000–2345, y el archivo resultante es idéntico al de la pulsera

#### Scenario: Sin datos
- **WHEN** la pulsera anuncia tamaño 0
- **THEN** se devuelve un archivo vacío y se envía el cierre sin pedir bloques

### Requirement: Cifrado según la pulsera

Los pedidos de bloque MUST ir sin cifrar cuando la pulsera indica `noEncrypt`, y cifrados en otro caso. Los chunks cifrados SHALL descifrarse antes de leerlos.

#### Scenario: noEncrypt
- **WHEN** `0x2C/0x03` trae `noEncrypt` verdadero
- **THEN** los `0x2C/0x04` van en claro y el resto de los pedidos cifrados

### Requirement: Errores

El sistema SHALL rechazar la descarga si el estado `0x7F` no es 100000, si el tamaño es `0xFFFFFFFF`, si un chunk llega con otro id de archivo u otro offset, o si no llega ningún chunk dentro del timeout.

#### Scenario: Estado de error con metadatos
- **WHEN** el init trae `0x7F` = 100004 junto al id y el tamaño
- **THEN** la descarga falla con `FILE_DOWNLOAD`

#### Scenario: Chunk fuera de orden
- **WHEN** un chunk llega con offset 400 cuando se esperaba 300
- **THEN** la descarga falla en lugar de devolver un archivo corrupto
