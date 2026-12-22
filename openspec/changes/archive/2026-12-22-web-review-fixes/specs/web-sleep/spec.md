## ADDED Requirements

### Requirement: Etapas fuera de la sesión

Cuando la pulsera manda etapas antes del inicio o después del fin de la sesión, la web MUST mantener la duración y el horario de la sesión que informa la pulsera y decir cuánto tiempo de etapas quedó fuera, cuándo y de qué etapa.

#### Scenario: Despierto antes de la sesión
- **WHEN** la sesión va de 02:24 a 08:47 y hay una etapa "Despierto" de 02:03 a 02:24
- **THEN** la duración dice 6 h 23 min y debajo del total por etapa dice "21 min antes del inicio de la sesión (02:03 a 02:24)"
