# band-settings-card Specification

## Purpose
TBD - created by archiving change band-settings-card. Update Purpose after archive.

## Requirements

### Requirement: Estado de la pulsera

Ajustes SHALL mostrar, para la pulsera vinculada, la batería con su hora, la última lectura, el firmware y la cantidad de servicios y comandos, y un botón para leerla ahora; lo que no se conoce MUST decir "sin dato", nunca un valor inventado.

#### Scenario: Pulsera leída
- **WHEN** la pulsera se leyó con esta versión de la app
- **THEN** la tarjeta muestra batería, última lectura, firmware y capacidades

#### Scenario: Lectura sin firmware
- **WHEN** una lectura no pudo pedir el firmware
- **THEN** la tarjeta sigue mostrando el último firmware conocido
