# weather-alerts Specification

## Purpose
TBD - created by archiving change weather-alerts. Update Purpose after archive.

## Requirements

### Requirement: Alertas oficiales en la ubicación

La app MUST notificar una sola vez cada alerta oficial vigente cuyo polígono contenga la ubicación guardada, y MUST NOT notificar alertas vencidas o canceladas.

#### Scenario: Alerta nueva
- **WHEN** el SMN publica una alerta vigente que cubre la ubicación
- **THEN** llega una notificación con el evento, el nivel y hasta cuándo rige, y la siguiente consulta no la repite

#### Scenario: Fuera de cobertura
- **WHEN** la ubicación no está en Argentina ni en Brasil
- **THEN** Ajustes indica que no hay fuente de alertas para esa ubicación

### Requirement: Fallas sin falsos "sin alertas"

Si una fuente no responde, la app MUST mostrar "alertas no disponibles" y MUST conservar las alertas conocidas hasta que venzan.

#### Scenario: Feed caído
- **WHEN** el feed del SMN no responde
- **THEN** Ajustes muestra "alertas no disponibles" y las alertas ya conocidas siguen listadas hasta su vencimiento
