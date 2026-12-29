## ADDED Requirements

### Requirement: Día simulado vacío

Un día sin datos simulados SHALL mostrar una sola línea que dice cómo crearlos ("Generar hasta ahora"), no las tarjetas y la tabla por hora vacías. La pantalla SHALL tener "‹ Ajustes" arriba.

#### Scenario: Día sin generar
- **WHEN** Santiago abre Datos simulados en un día sin datos
- **THEN** ve "No hay datos simulados para este día: «Generar hasta ahora» los crea."
