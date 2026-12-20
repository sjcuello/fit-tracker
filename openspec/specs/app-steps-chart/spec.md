# app-steps-chart Specification

## Purpose
TBD - created by archiving change app-steps-chart. Update Purpose after archive.

## Requirements

### Requirement: Gráfico de pasos por hora

Hoy MUST mostrar en la tarjeta de pasos, si el día tiene minutos con pasos, un gráfico con una columna por cada hora del día cuya altura es la suma de los pasos por minuto de esa hora, con la escala (de 0 a la hora con más pasos) y las horas a la vista. Una hora pasada sin minutos medidos MUST verse como sin datos, nunca como 0. Los pasos MUST salir de sumar deltas por minuto, nunca de sumar acumulados.

#### Scenario: Día con pasos
- **WHEN** el día tiene minutos con pasos
- **THEN** cada hora con minutos medidos muestra una barra proporcional a sus pasos, y la escala va de 0 a los pasos de la hora con más pasos

#### Scenario: Hora sin mediciones
- **WHEN** una hora que ya pasó no tiene ningún minuto con pasos
- **THEN** esa hora se ve en gris de "sin datos", sin barra

#### Scenario: Hora medida con 0 pasos
- **WHEN** una hora tiene minutos medidos y la suma de sus pasos es 0
- **THEN** esa hora se ve vacía, sin barra y sin gris

#### Scenario: Hora que todavía no pasó
- **WHEN** la hora es posterior al momento actual
- **THEN** esa hora se ve vacía, sin gris

#### Scenario: Día sin pasos
- **WHEN** el día no tiene ningún minuto con pasos
- **THEN** no hay gráfico y la tarjeta de pasos dice "Sin datos"

#### Scenario: Lector de pantalla
- **WHEN** un lector de pantalla llega a la tarjeta de pasos
- **THEN** lee el máximo de pasos en una hora y cuántas horas tienen datos
