## ADDED Requirements

### Requirement: Carga de la semana

Debajo de los minutos de intensidad, la pantalla MUST mostrar la carga de la semana elegida (TRIMP de Edwards) y, si se puede, si fue más baja, parecida o más alta que el promedio de las 4 semanas anteriores, con ese promedio. Si todavía no se puede comparar MUST decir desde qué semana se podrá. MUST NOT dar consejos de entrenamiento ni hablar de riesgo de lesión. Si algún minuto de los entrenamientos de la semana no tiene FC, MUST decir que la carga está incompleta. Sin año de nacimiento o sin entrenamientos en la semana MUST NOT mostrar carga.

#### Scenario: Sin historia suficiente
- **WHEN** la semana elegida es la del 21/12 y el primer entrenamiento es del 22/12
- **THEN** se ve su carga y "Se va a poder comparar con tus 4 semanas anteriores desde la semana del 18/1"

#### Scenario: Con historia
- **WHEN** hay 4 semanas anteriores completas
- **THEN** se ve la carga, el promedio de las 4 anteriores y "más baja", "parecida" o "más alta que lo habitual"
