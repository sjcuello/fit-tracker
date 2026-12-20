# web-period-summary Specification

## Purpose
Ver una semana o un mes de un vistazo, sin rellenar lo que falta.

## Requirements

### Requirement: Semana y mes navegables

La web SHALL ofrecer ver por día, semana (lunes a domingo) o mes calendario, moverse al período anterior y al siguiente sin pasar de hoy, y abrir un día desde la tabla.

#### Scenario: Cambio de mes
- **WHEN** se pide el mes anterior estando en un 31
- **THEN** se muestra el mes anterior completo, aunque tenga menos días

### Requirement: Lo que falta se ve

La web MUST mostrar "Sin datos" en todo valor ausente, sombrear los días pasados sin datos y decir en cuántos días de los transcurridos hay datos. Los días que todavía no pasaron no cuentan.

#### Scenario: Mes con días sin medir
- **WHEN** 10 días del mes no tienen pasos
- **THEN** el total dice "20 de 30 días", el promedio usa esos 20 y el gráfico sombrea los otros 10

### Requirement: Accesible

Cada gráfico SHALL recorrerse con teclado y tener una tabla equivalente, también en modo oscuro y en 320 px.

#### Scenario: Flechas
- **WHEN** el gráfico tiene foco y se usan las flechas
- **THEN** se anuncian el día y su valor, o "Sin datos"

### Requirement: Sin interpretación

La web MUST NOT calificar los valores ni dar consejos médicos.

#### Scenario: Puntaje promedio
- **WHEN** se muestra el puntaje promedio del sueño
- **THEN** se ve el número y en cuántas noches se basa, sin valoración
