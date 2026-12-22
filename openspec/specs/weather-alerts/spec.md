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

### Requirement: Horas de las alertas

En Ajustes y en la notificación, el inicio (si todavía no empezó) y el fin de una alerta MUST decirse en 24 h y relativos al día del teléfono: "hoy HH:MM", "mañana HH:MM", "ayer HH:MM" o "el <día de la semana> <día del mes> HH:MM" para otro día. MUST NOT usar a. m. / p. m.

#### Scenario: Alerta que termina hoy
- **WHEN** son las 17:30 y una alerta vigente vence hoy a las 20:59
- **THEN** se lee "hasta hoy 20:59"

#### Scenario: Alerta que empieza hoy y termina mañana
- **WHEN** son las 17:30 y una alerta empieza hoy a las 21:00 y vence mañana a las 02:59
- **THEN** se lee "desde hoy 21:00 hasta mañana 02:59"

#### Scenario: Más adelante
- **WHEN** el martes 22 una alerta vence el jueves 24 a las 02:59
- **THEN** se lee "hasta el jue 24 02:59"
