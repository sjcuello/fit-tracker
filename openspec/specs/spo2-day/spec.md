# spo2-day Specification

## Purpose
TBD - created by archiving change spo2-day. Update Purpose after archive.

## Requirements

### Requirement: SpO2 del día
Hoy (app) y Día (web) SHALL mostrar el SpO2 medido por la pulsera ese día como mínimo y máximo en %, con la cantidad de mediciones. Un día sin mediciones de SpO2 SHALL mostrarse como "sin dato", nunca como 0.

#### Scenario: Día con mediciones
- **WHEN** el día tiene minutos con SpO2 95, 98 y 96
- **THEN** se muestra "95–98" con "3 mediciones"

#### Scenario: Día sin mediciones
- **WHEN** ningún minuto del día tiene SpO2
- **THEN** la tarjeta dice "sin dato" y no muestra 0
