# huawei-device-setup Specification

## Purpose
Completar la configuración inicial de la pulsera después de autenticar, con las mínimas escrituras que la sacan de la pantalla de enlazar.

## Requirements

### Requirement: Pasos declarados

El sistema SHALL enviar la hora siempre y cada otro paso solo si la pulsera declara su comando o capacidad extendida, en el orden de Gadgetbridge.

#### Scenario: Pulsera sin capacidades
- **WHEN** la pulsera no declara ningún comando de configuración
- **THEN** solo se envía la hora y los demás pasos quedan `skipped`

### Requirement: Fallos aislados

El sistema SHALL informar cada paso como `ok`, `sent`, `skipped`, `rejected` (con el estado `0x7F`) o `failed`, y MUST seguir con los pasos siguientes.

#### Scenario: Acuerdos rechazados
- **WHEN** la pulsera responde a los acuerdos con un estado distinto de 100000
- **THEN** el paso queda `rejected` con ese estado y se envían los restantes

### Requirement: Sin datos de cuenta

El sistema MUST NOT enviar datos de una cuenta Huawei: la cuenta extendida va vacía.

#### Scenario: Cuenta extendida
- **WHEN** la pulsera declara `0x1A/0x05` y `0x1A/0x06`
- **THEN** el pedido lleva un único byte `0` en el tag `0x01`

### Requirement: Estado de configuración sin respuesta

El sistema SHALL escribir `0x01/0x3E` sin esperar respuesta.

#### Scenario: Pulsera multi-dispositivo
- **WHEN** la pulsera declara la capacidad extendida 109
- **THEN** el pedido se escribe y el paso queda `sent` sin esperar timeout
