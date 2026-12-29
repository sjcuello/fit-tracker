# history-screen Specification

## Purpose
Cómo se ordena Historial en la app: el promedio por día con días terminados, el gráfico de pasos por día y cada día legible sin leyenda.

## Requirements

### Requirement: Resumen con días terminados

Historial MUST mostrar arriba tres casillas con el promedio por día de pasos, calorías y sueño. Cada casilla MUST decir cuántos días o noches cuentan ("6 de 6 días").
- Los promedios de pasos y calorías MUST usar solo días terminados con datos: el día en curso MUST NOT entrar.
- El sueño MUST contar la noche que terminó hoy.
- Sin ningún dato, la casilla MUST decir "—", nunca 0.

#### Scenario: Semana con hoy recién empezado
- **WHEN** hoy lleva 302 pasos y los 6 días anteriores suman 24.532
- **THEN** la casilla de pasos dice 4.089 y "6 de 6 días"

### Requirement: Gráfico de pasos por día

Historial MUST mostrar un gráfico con una columna por día, del más viejo al más nuevo, con la escala de 0 al día con más pasos.
- Un día sin pasos MUST verse gris, nunca como 0.
- El día en curso MUST verse más claro.
- En Semana cada columna MUST llevar su número de día; en Mes solo la primera fecha y "Hoy".
- El lector de pantalla MUST oír el máximo, el día en que fue y cuántos días tienen datos.

#### Scenario: Mes con días antes de la pulsera
- **WHEN** el mes empieza con días sin ningún dato
- **THEN** el gráfico empieza en el primer día con datos

### Requirement: Días legibles sin leyenda

Cada día MUST ser una fila de dos líneas que abre ese día en Hoy:
- arriba el nombre del día, "Hoy, en curso" o, si corresponde, "· FC incompleta";
- abajo los valores con su nombre o "sin datos" ("302 pasos · 26 kcal · FC 45–94 · sueño 7 h 03").

Dos o más días seguidos sin ningún dato al principio del período MUST mostrarse en una sola línea con sus fechas ("30 de noviembre a 18 de diciembre: sin datos"). Un día sin datos entre días con datos MUST conservar su fila.

#### Scenario: Día sin sueño
- **WHEN** el viernes no tiene noche registrada
- **THEN** su fila dice "sin sueño" y no "0 h"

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
