## MODIFIED Requirements

### Requirement: Gráfico de pasos por día

Historial MUST mostrar un gráfico con una columna por día, del más viejo al más nuevo, con la escala de 0 al día con más pasos.
- Un día sin pasos MUST verse gris, nunca como 0.
- El día en curso MUST verse más claro.
- En Semana cada columna MUST llevar su número de día; en Mes solo la primera fecha y "Hoy".
- El lector de pantalla MUST oír el máximo, el día en que fue y cuántos días tienen datos.

#### Scenario: Mes con días antes de la pulsera
- **WHEN** el mes empieza con días sin ningún dato
- **THEN** el gráfico empieza en el primer día con datos

## ADDED Requirements

### Requirement: Gráfico de sueño por noche

Debajo del gráfico de pasos, Historial MUST mostrar "Sueño por noche".
- Es un gráfico con el mismo formato, una columna por día con la noche más larga que terminó ese día.
- La escala va de 0 a la noche más larga, en horas y minutos.
- Un día sin sueño MUST verse gris, nunca como 0.
- El día de hoy MUST verse como los demás, porque su noche ya terminó.
- El lector de pantalla MUST oír el máximo, el día en que fue y cuántos días tienen datos.

#### Scenario: Semana con noches sin datos
- **WHEN** el 24 y el 25 no tienen sueño y la noche más larga es de 8 h 13 el 28
- **THEN** el 24 y el 25 se ven grises y la escala dice "8 h 13"

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla llega al gráfico
- **THEN** oye "Gráfico de sueño por día: máximo 8 h 13 el lunes 28, 5 de 7 días con datos"
