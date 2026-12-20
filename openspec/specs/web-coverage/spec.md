# web-coverage Specification

## Purpose
TBD - created by archiving change web-coverage. Update Purpose after archive.

## Requirements

### Requirement: Cobertura de FC por horas

La web SHALL mostrar la cobertura de la FC como horas con al menos un minuto de FC sobre las horas transcurridas del día (24 en un día pasado, las empezadas en el de hoy), y MUST NOT usar los minutos medidos ni los pasos como señal de cobertura.

#### Scenario: Día pasado
- **WHEN** un día pasado tiene FC en 18 de sus horas
- **THEN** la vista Día dice "FC en 18 de 24 horas"

#### Scenario: Hoy a media mañana
- **WHEN** son las 09:30 y hubo FC en 8 horas
- **THEN** dice "FC en 8 de 10 horas"

### Requirement: Días incompletos en texto

En la vista Semana/Mes, la web SHALL mostrar por día las horas con FC y marcar en texto "día incompleto" (no solo con color) todo día pasado con FC en menos de 12 de 24 horas, en la tabla día por día y en la lectura del gráfico de FC por día; la ficha de FC del período MUST decir cuántos días fueron incompletos. Hoy cuenta contra sus horas empezadas y nunca es incompleto antes de terminar.

#### Scenario: Día con la pulsera puesta pocas horas
- **WHEN** un día pasado tiene FC en 9 horas
- **THEN** la tabla dice "9 de 24 h, día incompleto" y la ficha cuenta 1 día incompleto

#### Scenario: Hoy con pocas horas
- **WHEN** hoy tiene FC en 3 de 9 horas empezadas
- **THEN** dice "3 de 9 h" sin marcarlo incompleto

#### Scenario: Día sin FC
- **WHEN** un día pasado no tiene ningún minuto de FC
- **THEN** dice "Sin datos" y no cuenta como día incompleto
