## ADDED Requirements

### Requirement: Clima después de vincular
La app SHALL mandar el clima a la pulsera al terminar de vincularla, si el clima está activado, sin esperar el intervalo de 30 min.

#### Scenario: Pulsera recién vinculada
- **WHEN** termina "Vincular la pulsera" y el clima está activado
- **THEN** la pulsera recibe el clima actual y el pronóstico en esa misma sesión
