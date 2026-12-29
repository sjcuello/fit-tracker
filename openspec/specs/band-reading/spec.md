# band-reading Specification

## Purpose
TBD - created by archiving change band-catch-up. Update Purpose after archive.

## Requirements

### Requirement: Recuperar lo atrasado

La lectura MUST empezar 2 horas antes de la última completa, o 7 días atrás si no hay una o es más vieja.

#### Scenario: Tres días sin el teléfono
- **WHEN** la última lectura fue hace 3 días
- **THEN** se leen esos 3 días, sin huecos ni duplicados

#### Scenario: Minuto que cambió
- **WHEN** un minuto ya guardado llega con otro valor
- **THEN** se corrige y no se repite

### Requirement: Un corte no pierde lo leído

Cada tramo MUST guardarse junto con su cursor.

#### Scenario: La pulsera se aleja a mitad de la lectura
- **WHEN** la conexión se corta en el tercer tramo
- **THEN** los dos primeros quedan guardados y la próxima lectura sigue desde ahí

### Requirement: El sueño no frena los pasos

Si el sueño no se puede leer, los minutos MUST quedar guardados y el motivo MUST verse.

#### Scenario: Estado 144001
- **WHEN** la pulsera rechaza el archivo de sueño
- **THEN** se guardan los minutos, se informa el motivo y el sueño se pide otra vez en la próxima lectura

### Requirement: Una conexión a la vez

La app MUST NOT abrir una segunda conexión mientras hay una en curso.

#### Scenario: Dos lecturas superpuestas
- **WHEN** se toca Actualizar con otra lectura en curso
- **THEN** la segunda se rechaza y la primera termina bien
