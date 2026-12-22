## ADDED Requirements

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
