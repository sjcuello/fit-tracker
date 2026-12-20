# api-export Specification

## Purpose
Que el dueño pueda llevarse todos sus datos tal como están guardados, sin ver nada de otra cuenta.

## Requirements

### Requirement: Exportación completa de lo propio

El sistema SHALL devolver en `GET /v1/export` un JSON con `schemaVersion`, `exportedAt`, la cuenta, sus pulseras, todos sus minutos y la última revisión de cada noche con sus etapas, en orden. Cada registro lleva pulsera, fuente, revisión, el tiempo medido, `receivedAt` e `ingestedAt` en UTC. El archivo se descarga como adjunto.

#### Scenario: Coincide con lo guardado
- **WHEN** un usuario exporta
- **THEN** cada minuto y cada noche coinciden con PostgreSQL, también con más minutos de los que entran en una página interna

#### Scenario: Valor no medido
- **WHEN** un minuto no tiene SpO2 o una noche no tiene HRV
- **THEN** el campo está con `null`; un 0 medido sigue siendo 0

#### Scenario: Noche corregida y sin etapas
- **WHEN** una noche llegó en una revisión nueva sin tramos
- **THEN** aparece una vez, con esa revisión y la lista de etapas vacía

### Requirement: Solo datos propios y sin secretos

El sistema MUST tomar el usuario del token, sin parámetros que nombren a otro, y MUST NOT incluir contraseñas, sesiones, identidad del proveedor ni datos internos de sincronización.

#### Scenario: Acceso cruzado
- **WHEN** Bob exporta, aunque agregue `userId` en la URL
- **THEN** recibe solo su cuenta, su pulsera y sus registros, y nada de Alice

#### Scenario: Sin sesión
- **WHEN** se pide sin token válido
- **THEN** responde 401

### Requirement: Tamaño acotado en memoria

El sistema SHALL enviar la exportación en partes, leída de una sola foto de la base, y liberar la conexión si el cliente corta.

#### Scenario: Descarga cortada
- **WHEN** el cliente corta después del primer fragmento
- **THEN** no queda ninguna transacción abierta en PostgreSQL
