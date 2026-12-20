## MODIFIED Requirements

### Requirement: Huecos visibles

La web SHALL cortar la línea y sombrear todo tramo de más de 5 minutos sin datos, y MUST NOT mostrarlo como 0.

#### Scenario: Pulsera cargando
- **WHEN** faltan 50 minutos de datos
- **THEN** la línea se interrumpe, la zona queda sombreada y el resumen de FC indica en cuántas horas hubo FC

#### Scenario: Día sin datos
- **WHEN** no hay ninguna muestra
- **THEN** lo dice en texto, sin gráficos ni totales en 0
