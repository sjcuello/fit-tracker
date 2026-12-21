## ADDED Requirements

### Requirement: Dispositivo propio por id

La API SHALL devolver un dispositivo solo a su dueño, y MUST responder el mismo 404 para uno ajeno o inexistente.

#### Scenario: Dueño
- **WHEN** Alice pide `GET /v1/devices/:id` de su pulsera
- **THEN** recibe 200 con el dispositivo

#### Scenario: Otro usuario
- **WHEN** Bob pide la pulsera de Alice
- **THEN** recibe 404 `DEVICE_NOT_FOUND`, igual que con un id que no existe

#### Scenario: Sin token o id inválido
- **WHEN** falta el token, o el id no es un UUID
- **THEN** responde 401, o 400
