# history-calories Specification

## Purpose
TBD - created by archiving change history-calories. Update Purpose after archive.

## Requirements

### Requirement: Calorías en Historial

Historial MUST mostrar el promedio de kcal por día con datos (solo los días con calorías) y las kcal de cada día, redondeadas desde las cal de la pulsera. Un día sin minutos con calorías MUST mostrarse sin dato ("—"), nunca como 0, y MUST NOT contar en el promedio.

#### Scenario: Semana con calorías dos días
- **WHEN** la semana tiene 208 kcal un día, 2 kcal otro y el resto sin calorías
- **THEN** el recuadro muestra 105 kcal de 2 días y los otros días muestran "—"

#### Scenario: Lector de pantalla
- **WHEN** el lector de pantalla lee un día con calorías
- **THEN** dice las kcal de ese día
