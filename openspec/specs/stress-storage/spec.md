# stress-storage Specification

## Purpose
TBD - created by archiving change stress-storage. Update Purpose after archive.

## Requirements

### Requirement: Estrés guardado y visible

La app SHALL guardar cada medición automática de estrés de la pulsera en el minuto en que terminó, subirla con el lote y mostrar el mínimo y el máximo del día en Hoy y en la web, y MUST mostrar "sin dato" cuando el día no tiene mediciones.

#### Scenario: Día con mediciones
- **WHEN** la pulsera midió el estrés varias veces y la app la leyó
- **THEN** Hoy y la vista Día muestran el mínimo y el máximo del puntaje y cuántas mediciones hubo

#### Scenario: Día sin mediciones
- **WHEN** no hay mediciones de estrés ese día
- **THEN** la tarjeta dice que no hay dato, nunca 0

### Requirement: Sin pisar otros datos

Guardar el estrés MUST NOT cambiar los pasos, la FC ni las calorías del mismo minuto, y leer los pasos MUST NOT borrar el estrés.

#### Scenario: Mismo minuto
- **WHEN** un minuto tiene pasos y después recibe un puntaje de estrés, y luego se vuelven a leer los pasos
- **THEN** el minuto conserva los pasos y el puntaje
