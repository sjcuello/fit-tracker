# history-calories Specification

## Purpose
TBD - created by archiving change history-calories. Update Purpose after archive.

## Requirements

### Requirement: Calorías en Historial

Historial MUST mostrar:
- el promedio de kcal por día, con solo los días terminados que tienen calorías;
- las kcal de cada día, redondeadas desde las cal de la pulsera.

Un día sin minutos con calorías MUST decir "kcal sin datos", nunca 0, y MUST NOT contar en el promedio.

#### Scenario: Semana con calorías dos días
- **WHEN** la semana tiene, entre los días terminados, 208 kcal un día, 2 kcal otro y el resto sin calorías
- **THEN** la casilla muestra 105 kcal con "2 de 6 días", y los otros días dicen "kcal sin datos"

#### Scenario: Lector de pantalla
- **WHEN** el lector de pantalla lee un día con calorías
- **THEN** dice las kcal de ese día
