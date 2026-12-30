## ADDED Requirements

### Requirement: Calorías por hora en Hoy

La tarjeta Calorías de Hoy MUST mostrar un gráfico con una columna por hora del día, con las kcal de esa hora (suma de sus minutos, en cal pasadas a kcal) y la escala de 0 a la hora con más kcal.
- Una hora sin minutos con calorías MUST verse gris, nunca como 0.
- El lector de pantalla MUST oír el máximo, la hora en que fue y cuántas horas tienen datos.

#### Scenario: Mañana con una caminata
- **WHEN** a las 10:48 hay calorías de 00 a 01 y de 09 a 10, y la hora de 09 suma 9 kcal
- **THEN** el gráfico tiene esas columnas, las horas de 02 a 08 en gris y la escala dice 9

#### Scenario: Día sin calorías
- **WHEN** ninguna hora del día tiene calorías
- **THEN** la tarjeta no muestra gráfico ni 0
