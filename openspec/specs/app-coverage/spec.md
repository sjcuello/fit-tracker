# app-coverage Specification

## Purpose
TBD - created by archiving change app-coverage. Update Purpose after archive.

## Requirements

### Requirement: Cobertura del día en horas con FC

La app MUST medir la cobertura de un día como la cantidad de horas con al menos un minuto de frecuencia cardíaca, sobre las horas transcurridas del día: 24 para un día pasado y, para el día de hoy, las horas que ya pasaron contando la actual. Los pasos MUST NOT contar como cobertura. La regla MUST vivir en una sola función pura que usan Hoy e Historial.

#### Scenario: Hora con FC
- **WHEN** una hora tiene al menos un minuto con FC
- **THEN** cuenta como hora con FC

#### Scenario: Hora solo con pasos
- **WHEN** una hora tiene minutos con pasos pero ninguno con FC
- **THEN** no cuenta como hora con FC

#### Scenario: Día de hoy
- **WHEN** el día es hoy y son las 9:20
- **THEN** las horas transcurridas son 10

### Requirement: Cobertura en Hoy

La tarjeta de frecuencia cardíaca de Hoy MUST mostrar como detalle "lpm, mínima y máxima · FC en N de M horas", con N las horas con FC y M las horas transcurridas, en lugar de los minutos medidos.

#### Scenario: Día con FC
- **WHEN** el día tiene FC en 17 de sus 24 horas
- **THEN** el detalle dice "lpm, mínima y máxima · FC en 17 de 24 horas"

#### Scenario: Día sin FC
- **WHEN** el día no tiene ningún minuto con FC
- **THEN** la tarjeta dice "Sin datos", sin cobertura

### Requirement: Día incompleto en Historial

Historial MUST marcar como incompleto un día terminado que tiene FC en menos de 12 de sus horas, con una marca de texto visible junto al rango de FC (no solo color) y "incompleto" en lo que lee el lector de pantalla. El día de hoy MUST NOT marcarse antes de terminar. Un día sin ninguna FC MUST seguir mostrando "—", sin marca. La leyenda MUST explicar la marca.

#### Scenario: Día pasado con pocas horas
- **WHEN** un día pasado tiene FC en 8 de sus 24 horas
- **THEN** su fila muestra "!" antes del rango de FC y el lector de pantalla dice "incompleto"

#### Scenario: Día pasado completo
- **WHEN** un día pasado tiene FC en 12 o más horas
- **THEN** su fila no tiene marca

#### Scenario: Hoy
- **WHEN** el día es hoy, con cualquier cantidad de horas con FC
- **THEN** su fila no tiene marca

#### Scenario: Día sin FC
- **WHEN** un día pasado no tiene ningún minuto con FC
- **THEN** su FC se ve "—", sin marca de incompleto
