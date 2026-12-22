# web-sleep Specification

## Purpose
Ver cómo fue la noche sin que lo no medido parezca un cero ni un diagnóstico.

## Requirements

### Requirement: La noche del día en que termina

La web SHALL mostrar en cada día las sesiones que terminan ese día en la zona del usuario, cada una por separado.

#### Scenario: Noche y siesta
- **WHEN** el día tiene una noche y una siesta
- **THEN** cada una muestra su horario, resumen y etapas, sin sumarse

#### Scenario: Día sin noche
- **WHEN** ninguna sesión termina ese día y hay pasos o FC
- **THEN** la sección de sueño lo dice en texto, sin valores en 0

### Requirement: Lo que falta se ve

La web MUST mostrar "Sin datos" en todo valor ausente y SHALL sombrear los tramos de la sesión sin etapa. Una etapa que no apareció en la noche SHALL decir "No registrada": no es lo mismo que no haber medido.

#### Scenario: Noche sin etapas
- **WHEN** la noche tiene resumen pero no etapas
- **THEN** se ve el resumen y un texto en lugar del gráfico

#### Scenario: Etapa desconocida
- **WHEN** la pulsera informó una etapa que no se reconoce
- **THEN** aparece como "Etapa desconocida", distinta de un tramo sin datos

### Requirement: Accesible

El gráfico de etapas SHALL recorrerse con teclado y tener una tabla equivalente.

#### Scenario: Flechas
- **WHEN** el gráfico tiene foco y se usan las flechas
- **THEN** se anuncian la etapa, el horario y la duración de cada tramo, también de los que no tienen datos

### Requirement: Sin interpretación

La web MUST NOT calificar los valores ni dar consejos médicos.

#### Scenario: Puntaje bajo
- **WHEN** el puntaje informado es bajo
- **THEN** se muestra el número sin color ni texto de valoración

### Requirement: Etapas fuera de la sesión

Cuando la pulsera manda etapas antes del inicio o después del fin de la sesión, la web MUST mantener la duración y el horario de la sesión que informa la pulsera y decir cuánto tiempo de etapas quedó fuera, cuándo y de qué etapa.

#### Scenario: Despierto antes de la sesión
- **WHEN** la sesión va de 02:24 a 08:47 y hay una etapa "Despierto" de 02:03 a 02:24
- **THEN** la duración dice 6 h 23 min y debajo del total por etapa dice "21 min antes del inicio de la sesión (02:03 a 02:24)"
