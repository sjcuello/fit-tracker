## ADDED Requirements

### Requirement: Noche por id

La API SHALL devolver una noche propia con sus etapas y la misma forma que la lista, más su dispositivo y fuente; MUST responder el mismo 404 para una ajena o inexistente.

#### Scenario: Dueño
- **WHEN** Alice pide `GET /v1/sleep/sessions/:id` de una noche de la lista
- **THEN** recibe esa noche igual que en la lista, con `deviceId` y `source`, y sin los valores no medidos

#### Scenario: Otro usuario
- **WHEN** Bob pide la noche de Alice
- **THEN** recibe 404 `SLEEP_SESSION_NOT_FOUND`, igual que con un id que no existe
