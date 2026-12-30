## ADDED Requirements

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
