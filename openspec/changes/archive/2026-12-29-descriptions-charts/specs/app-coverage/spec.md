## MODIFIED Requirements

### Requirement: Cobertura en Hoy

La tarjeta de frecuencia cardíaca de Hoy MUST mostrar como detalle "mínima y máxima · medida en N de M horas", con N las horas con FC y M las horas transcurridas, en lugar de los minutos medidos.

#### Scenario: Día con FC
- **WHEN** el día tiene FC en 17 de sus 24 horas
- **THEN** el detalle dice "mínima y máxima · medida en 17 de 24 horas"

#### Scenario: Día sin FC
- **WHEN** el día no tiene ningún minuto con FC
- **THEN** la tarjeta dice "Sin datos", sin cobertura
