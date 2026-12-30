# history-screen Specification

## Purpose
Cómo se ordena Historial en la app: semanas de lunes a domingo, las rachas de objetivos, el promedio por día con días terminados, los gráficos y la lista por día (Semana) o por semana (Mes), legibles sin leyenda.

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

Historial MUST mostrar un gráfico de pasos con la escala de 0 a la columna más alta, de la más vieja a la más nueva.
- En Semana MUST haber una columna por día, con los pasos del día y su número de día debajo.
- En Mes MUST haber una columna por semana, de lunes a domingo, con el promedio por día de los días con datos, y debajo la fecha del lunes ("21/12") o "Esta" para la semana en curso.
- Un día o una semana sin pasos MUST verse gris, nunca como 0.
- El día en curso, o la semana en curso en Mes, MUST verse más claro.
- El lector de pantalla MUST oír el máximo, el día o la semana en que fue y cuántos días o semanas tienen datos.

#### Scenario: Mes con días antes de la pulsera
- **WHEN** el mes empieza con semanas sin ningún dato
- **THEN** el gráfico empieza en la primera semana con datos

#### Scenario: Semana con días sin pulsera
- **WHEN** la semana del 21/12 tiene 5 días con datos que suman 20.000 pasos y 2 días sin datos
- **THEN** su columna en Mes vale 4.000, no 2.857

### Requirement: Días legibles sin leyenda

En Semana, cada día MUST ser una fila de dos líneas que abre ese día en Hoy:
- arriba el nombre del día, "Hoy, en curso" o, si corresponde, "· FC incompleta";
- abajo los valores con su nombre o "sin datos" ("302 pasos · 26 kcal · FC 45–94 · sueño 7 h 03").

En Mes, la lista MUST llamarse "Semanas" y tener una fila por semana:
- arriba sus fechas ("21 a 27 de diciembre") o "Esta semana, en curso";
- abajo cuántos días tienen datos y los promedios por día con datos ("7 de 7 días · 4.120 pasos/día · 231 kcal/día · sueño 6 h 32"); pasos y calorías sin el día en curso;
- tocarla MUST abrir esa semana en Semana.

Dos o más días o semanas seguidos sin ningún dato al principio del período MUST mostrarse en una sola línea con sus fechas ("30 de noviembre a 18 de diciembre: sin datos"). Uno sin datos entre otros con datos MUST conservar su fila.

#### Scenario: Día sin sueño
- **WHEN** el viernes no tiene noche registrada
- **THEN** su fila dice "sin sueño" y no "0 h"

#### Scenario: Semana sin sueño
- **WHEN** ninguna noche de una semana tiene sueño
- **THEN** su fila dice "sin sueño" y no "0 h"

### Requirement: Gráfico de sueño por noche

Debajo del gráfico de pasos, Historial MUST mostrar "Sueño por noche", con el mismo formato.
- En Semana, una columna por día con la noche más larga que terminó ese día.
- En Mes, una columna por semana con el promedio de las noches con sueño de esa semana.
- La escala va de 0 a la columna más alta, en horas y minutos.
- Un día o una semana sin sueño MUST verse gris, nunca como 0.
- El día de hoy MUST verse como los demás, porque su noche ya terminó. En Mes, la semana en curso MUST verse más clara.
- El lector de pantalla MUST oír el máximo, el día o la semana en que fue y cuántos tienen datos.

#### Scenario: Semana con noches sin datos
- **WHEN** el 24 y el 25 no tienen sueño y la noche más larga es de 8 h 13 el 28
- **THEN** el 24 y el 25 se ven grises y la escala dice "8 h 13"

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla llega al gráfico
- **THEN** oye "Gráfico de sueño por día: máximo 8 h 13 el lunes 28, 5 de 7 días con datos"

### Requirement: Rachas de objetivos

Arriba de los promedios, Historial MUST mostrar "Rachas": una línea por objetivo conocido de ejercicio, calorías y pasos, con la racha actual en días y la mejor. Sin tira de puntos por día (Santiago, 30/12).
- Un día cumple si su valor llega al objetivo que regía al terminar ese día: minutos de los entrenamientos que empezaron ese día, kcal totales del día o pasos totales del día.
- Un día sin datos MUST NOT cortar ni sumar a la racha: nunca cuenta como no cumplido.
- Hoy MUST sumar si ya se cumplió y MUST NOT cortar la racha.
- Los días antes del primer objetivo conocido MUST NOT contar.
- La racha y la mejor MUST contar todos los días desde el primer objetivo conocido, no solo el período.
- Sin ningún objetivo conocido MUST decir "Cargá tus objetivos ›" y abrir Objetivos.
- El lector de pantalla MUST oír una frase por objetivo con la racha y la mejor.

#### Scenario: Día sin datos en medio
- **WHEN** el objetivo de pasos es 8.000 y los días fueron 9.000, sin datos, 8.500
- **THEN** la racha de pasos es de 2 días

#### Scenario: Día no cumplido
- **WHEN** después de dos días cumplidos un día tiene 7.000 pasos con objetivo 8.000
- **THEN** la racha vuelve a 0 y la mejor queda en 2

#### Scenario: Entrenamiento sin duración
- **WHEN** un día tiene un entrenamiento sin duración
- **THEN** ese día queda sin datos para la racha de ejercicio

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla llega a la línea de pasos
- **THEN** oye "Racha de pasos: 2 días seguidos, la mejor 2"

### Requirement: Períodos por semana calendario

Las semanas de Historial MUST ir de lunes a domingo, en la zona del teléfono.
- **Semana** MUST mostrar una semana, al abrir la actual ("Esta semana"), con ‹ y › para ir a otras. › MUST estar apagado en la semana actual, y ‹ en la semana del primer dato guardado. Los días que todavía no pasaron MUST verse vacíos, sin gris, y MUST NOT tener fila.
- **Mes** MUST mostrar las últimas 5 semanas, incluida la actual.
- Elegir Semana o Mes en el selector MUST volver a la semana actual.

#### Scenario: Semana actual un miércoles
- **WHEN** Santiago abre Historial el miércoles 30/12
- **THEN** ve "Esta semana" con las columnas del 28 al 3, y del 31 al 3 vacías y sin fila

#### Scenario: Abrir una semana desde Mes
- **WHEN** en Mes toca "21 a 27 de diciembre"
- **THEN** ve Semana con esa semana día por día y "21 a 27 de diciembre" entre ‹ y ›

### Requirement: Gráficos de estrés y SpO2

Debajo del sueño, Historial MUST mostrar "Estrés por día" y "SpO2 por día", con el formato de los otros gráficos.
- **Estrés:** cada columna es el promedio de las mediciones de ese día, o de esa semana en Mes, con la escala de 0 a la columna más alta.
- **SpO2:** cada columna va de la mínima a la máxima de ese día, o de esa semana en Mes, con la escala de la mínima a la máxima del período.
- **Título:** dice el promedio del período, calculado como suma de mediciones sobre su cantidad, nunca como promedio de promedios.
- **Sin mediciones:** un día o una semana sin mediciones MUST verse gris, nunca como 0.
- **Hoy:** el día de hoy o la semana en curso MUST verse más claro.
- **Lector de pantalla:** MUST oír el máximo de estrés o el rango de SpO2, y cuántos días o semanas tienen datos.

#### Scenario: Semana con estrés
- **WHEN** el lunes tiene mediciones de estrés 20 y 40, el martes 30 y el miércoles no tiene
- **THEN** la columna del lunes vale 30, la del martes 30, la del miércoles es gris y el título dice promedio 30

#### Scenario: SpO2 por día
- **WHEN** la SpO2 del lunes fue de 93 a 99 % y la del martes de 95 a 98 %
- **THEN** la columna del lunes va de 93 a 99, la del martes de 95 a 98 y la escala dice 99 arriba y 93 abajo

#### Scenario: Lector de pantalla en SpO2
- **WHEN** un lector de pantalla llega al gráfico de SpO2
- **THEN** oye "Gráfico de SpO2 por día: de 93 % a 99 %, 2 de 7 días con datos"
