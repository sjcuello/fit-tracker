# huawei-ble-link Specification

## Purpose
Intercambiar peticiones y respuestas con la pulsera sobre un transporte BLE abstracto, sin que el código de protocolo dependa de la plataforma.

## Requirements

### Requirement: Petición y respuesta

El sistema SHALL escribir las tramas de la petición por el transporte y SHALL resolverla con la primera respuesta del mismo servicio y comando, aunque llegue partida en varias notificaciones.

#### Scenario: Respuesta partida
- **WHEN** la respuesta llega en dos notificaciones
- **THEN** la petición se resuelve con el TLV completo

### Requirement: Una petición en vuelo

El sistema MUST escribir una petición recién cuando la anterior terminó (respuesta, error o timeout).

#### Scenario: Dos peticiones simultáneas
- **WHEN** se piden dos comandos a la vez
- **THEN** el segundo se escribe después de la respuesta del primero

### Requirement: Fallas

El sistema SHALL rechazar la petición con `TIMEOUT` si no hay respuesta a tiempo, con el error del codec si llega una trama corrupta y con `LINK_CLOSED` si se cierra el enlace. Una respuesta que nadie espera SHALL entregarse a `onUnsolicited`.

#### Scenario: Respuesta tardía
- **WHEN** la respuesta llega después del timeout
- **THEN** va a `onUnsolicited` y la petición siguiente funciona

#### Scenario: Trama corrupta
- **WHEN** la respuesta tiene el CRC mal
- **THEN** la petición se rechaza con `BAD_CHECKSUM` sin esperar el timeout

### Requirement: Cifrado tras la autenticación

Una vez fijada la sesión, el sistema SHALL cifrar cada petición y descifrar las respuestas cifradas.

#### Scenario: Sesión fijada
- **WHEN** se fija la sesión y se envía una petición
- **THEN** la pulsera la recibe cifrada y la respuesta cifrada se lee en claro
