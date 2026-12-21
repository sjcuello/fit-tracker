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

### Requirement: Apodo de la pulsera

La API SHALL dejar que el dueño cambie o borre el apodo de su pulsera con `PATCH /v1/devices/:id`, y MUST rechazar cualquier otro campo y un apodo vacío o de más de 40 caracteres.

#### Scenario: Dueño
- **WHEN** Alice manda `{ "nickname": "Band de Santi" }` y después `{ "nickname": null }`
- **THEN** recibe 200 con el apodo, y después sin apodo

#### Scenario: Otro usuario o cuerpo inválido
- **WHEN** Bob intenta cambiar el apodo de la pulsera de Alice, o Alice manda un apodo vacío u otro campo
- **THEN** Bob recibe 404 `DEVICE_NOT_FOUND` y Alice 400, y nada cambia
