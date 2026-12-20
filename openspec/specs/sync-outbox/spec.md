# sync-outbox Specification

## Purpose
Entregar al servidor cada revisión de cada dato sin perderla ni duplicarla, aunque se corte la red o muera la app.

## Requirements

### Requirement: Lotes inmutables

El sistema SHALL reintentar un lote con el mismo id y el mismo contenido, y MUST marcarlo confirmado solo con un ACK válido de ese lote.

#### Scenario: Respuesta perdida
- **WHEN** el servidor confirma pero la respuesta no llega
- **THEN** se reenvía el mismo lote y no hay duplicados

#### Scenario: Respuesta ajena
- **WHEN** llega un 200 que no es un ACK del lote
- **THEN** el lote queda para reintentar

### Requirement: Corrección durante el envío

El sistema SHALL confirmar solo la revisión incluida en el lote.

#### Scenario: Dato corregido en vuelo
- **WHEN** un minuto cambia mientras su lote se está enviando
- **THEN** la revisión nueva queda pendiente y va en el lote siguiente

### Requirement: Nada se pierde

El sistema MUST conservar los lotes bloqueados o rechazados con su motivo y SHALL poder reencolarlos.

#### Scenario: Sesión vencida
- **WHEN** el servidor responde 401
- **THEN** el ciclo se detiene y los lotes se envían después del login

#### Scenario: Registro inválido
- **WHEN** un registro no cumple el contrato
- **THEN** queda aparte con su motivo y el resto se envía

### Requirement: Recuperación

El sistema SHALL retomar un lote en vuelo cuando vence su lease.

#### Scenario: App cerrada durante el envío
- **WHEN** pasan 5 minutos sin resultado
- **THEN** el siguiente ciclo reenvía el mismo lote
