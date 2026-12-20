# mobile-simulated-day Specification

## Purpose
Probar la app sin pulsera, sin confundir lo inventado con lo medido.

## Requirements

### Requirement: Separado de lo real

La app MUST guardar lo simulado en una base distinta de la de la pulsera y MUST avisar en pantalla que es inventado.

#### Scenario: Generar datos
- **WHEN** se generan datos simulados
- **THEN** la base de la pulsera no cambia

### Requirement: Sin datos no es cero

La pantalla SHALL distinguir una hora sin datos de una hora con 0 pasos.

#### Scenario: Día que recién empieza
- **WHEN** todavía no hay minutos medidos hoy
- **THEN** muestra "Sin datos", no 0

### Requirement: Repetible

Generar de nuevo SHALL agregar solo los minutos nuevos.

#### Scenario: Segunda vez
- **WHEN** se genera otra vez
- **THEN** los minutos anteriores no se duplican ni cambian
