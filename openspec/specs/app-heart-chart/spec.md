# app-heart-chart Specification

## Purpose
TBD - created by archiving change app-heart-chart. Update Purpose after archive.

## Requirements

### Requirement: Gráfico de FC del día

Hoy MUST mostrar, si el día tiene FC, un gráfico con una columna por cada 15 minutos del día que va de la mínima a la máxima medidas en ese tramo, con la escala de valores y las horas a la vista. Un tramo sin mediciones MUST verse como sin datos, nunca como 0.

#### Scenario: Día con FC
- **WHEN** el día tiene minutos con FC
- **THEN** cada tramo de 15 minutos con mediciones muestra una barra de su mínima a su máxima, y la escala muestra la mínima y la máxima del día

#### Scenario: Tramo sin mediciones
- **WHEN** un tramo de 15 minutos no tiene FC
- **THEN** ese tramo se ve en gris de "sin datos", sin barra

#### Scenario: Día sin FC
- **WHEN** el día no tiene ningún minuto con FC
- **THEN** no hay gráfico y la tarjeta de FC dice "Sin datos"

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla llega al gráfico
- **THEN** lee la mínima y la máxima del día y cuántos tramos tienen datos

### Requirement: Gráficos de estrés y SpO2 del día

Si el día tiene mediciones de estrés o de SpO2, su tarjeta en Hoy MUST mostrar un gráfico con una columna por hora del día, que va de la mínima a la máxima medidas en esa hora, con la escala de la mínima y la máxima del día y las horas a la vista.
- Una hora sin mediciones MUST verse gris, nunca como 0.
- Sin ninguna medición en el día MUST NOT haber gráfico, y la tarjeta MUST decir "Sin datos".
- El lector de pantalla MUST oír la mínima, la máxima y cuántas horas tienen datos.

#### Scenario: SpO2 de noche
- **WHEN** la SpO2 tiene mediciones de 00 a 09 entre 94 y 99 %
- **THEN** esas horas muestran su barra, las demás se ven grises y la escala dice 94 y 99

#### Scenario: Día sin estrés
- **WHEN** el día no tiene mediciones de estrés
- **THEN** no hay gráfico y la tarjeta dice "Sin datos"
