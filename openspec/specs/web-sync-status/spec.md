# web-sync-status Specification

## Purpose
TBD - created by archiving change web-sync-status. Update Purpose after archive.

## Requirements

### Requirement: Estado de sincronización en la web

La web SHALL mostrar por pulsera la última subida recibida por el servidor y, por fuente, el último minuto y el fin de la última noche, leídos a demanda. Lo que nunca llegó MUST mostrarse como ausente, nunca como 0.

#### Scenario: Pulsera con datos
- **WHEN** la persona abre "Sincronización"
- **THEN** ve la fecha y hora local de la última subida, los lotes recibidos y las fechas por fuente

#### Scenario: Pulsera sin subidas
- **WHEN** la pulsera nunca subió datos
- **THEN** dice "Todavía no subió datos."

#### Scenario: Subidas atrasadas
- **WHEN** la última subida tiene más de 6 h
- **THEN** el texto se marca como alerta y sugiere revisar el teléfono
