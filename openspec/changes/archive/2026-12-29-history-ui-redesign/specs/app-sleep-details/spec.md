## MODIFIED Requirements

### Requirement: FC por día en el Historial

Cada día del Historial MUST mostrar la FC mínima–máxima en lpm como "FC 52–131", o "FC sin datos" si ese día no tiene mediciones, nunca 0. El texto MUST entrar en un teléfono de unos 360 dp de ancho.

#### Scenario: Día con FC
- **WHEN** el día tiene mediciones de FC entre 52 y 131 lpm
- **THEN** la fila muestra "FC 52–131"

#### Scenario: Día sin FC
- **WHEN** el día no tiene mediciones de FC
- **THEN** la fila muestra "FC sin datos"
