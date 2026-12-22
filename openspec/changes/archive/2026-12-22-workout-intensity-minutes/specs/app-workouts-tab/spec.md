## ADDED Requirements

### Requirement: Minutos de intensidad de la semana

Debajo del resumen de la semana elegida, la pantalla MUST mostrar sus minutos de intensidad (moderados, vigorosos y el equivalente), los lpm de cada umbral y la referencia de la OMS (150 minutos moderados o 75 vigorosos por semana) como dato, sin metas, rachas ni premios. MUST decir que solo cuenta minutos dentro de entrenamientos. Sin año de nacimiento MUST NOT mostrar minutos de intensidad.

#### Scenario: Semana con entrenamientos
- **WHEN** la semana elegida tiene entrenamientos con FC y hay FC máxima
- **THEN** se lee "Minutos de intensidad: N" con los moderados, los vigorosos, los umbrales en lpm y la referencia de la OMS

#### Scenario: Sin año de nacimiento
- **WHEN** no hay año de nacimiento en el teléfono
- **THEN** no hay minutos de intensidad

#### Scenario: Semana sin entrenamientos
- **WHEN** la semana elegida no tiene entrenamientos
- **THEN** no se muestran minutos de intensidad, nunca "0"
