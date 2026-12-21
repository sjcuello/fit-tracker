## ADDED Requirements

### Requirement: Borrar solo lo propio

La API MUST borrar solo los datos del actor del token y MUST pedir una confirmación explícita en el cuerpo.

#### Scenario: Borrar solo lo propio
- **WHEN** Alice borra sus datos
- **THEN** los datos de Bob siguen intactos y los de Alice ya no se exportan
