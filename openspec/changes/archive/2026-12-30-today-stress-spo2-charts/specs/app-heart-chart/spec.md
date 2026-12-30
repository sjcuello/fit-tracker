## ADDED Requirements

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
