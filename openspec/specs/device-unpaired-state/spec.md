# device-unpaired-state Specification

## Purpose
TBD - created by archiving change device-unpaired-state. Update Purpose after archive.

## Requirements

### Requirement: Desvinculación lógica

La API SHALL guardar cuándo se desvinculó una pulsera propia y borrarlo al volver a vincularla, y MUST seguir aceptando sus datos.

#### Scenario: Desvincular y volver
- **WHEN** Alice manda `{ "paired": false }` dos veces y después `{ "paired": true }`
- **THEN** la pulsera tiene `unpairedAt` con la primera fecha, sigue recibiendo lotes, y al final ya no tiene `unpairedAt`

#### Scenario: Otro usuario o cuerpo vacío
- **WHEN** Bob intenta desvincular la pulsera de Alice, o Alice manda `{}`
- **THEN** Bob recibe 404 `DEVICE_NOT_FOUND` y Alice 400

### Requirement: Visible en la web

La web SHALL mostrar el apodo de la pulsera en el selector y MUST indicar cuando está desvinculada.

#### Scenario: Pulsera desvinculada con apodo
- **WHEN** la pulsera se llama "Pulsera de prueba" y está desvinculada
- **THEN** el selector dice "Pulsera de prueba (desvinculada)"
