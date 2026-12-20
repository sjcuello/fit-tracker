# api-devices Specification

## Purpose
Asociar cada pulsera a un único dueño.

## Requirements

### Requirement: Registro idempotente

La API SHALL registrar un dispositivo con el id del teléfono y actualizarlo si el mismo usuario lo repite.

#### Scenario: Dos registros a la vez
- **WHEN** llegan dos registros iguales en paralelo
- **THEN** ambos responden 200 y hay un solo dispositivo

#### Scenario: Firmware desconocido
- **WHEN** se repite el registro sin firmware
- **THEN** se conserva el firmware ya conocido

### Requirement: Dispositivos propios

La API MUST impedir que un usuario vea o tome el dispositivo de otro.

#### Scenario: Acceso cruzado
- **WHEN** B lista dispositivos o registra el id de un dispositivo de A
- **THEN** no ve el de A, recibe 409 y el de A no cambia
