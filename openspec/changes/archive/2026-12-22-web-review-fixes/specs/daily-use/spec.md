## ADDED Requirements

### Requirement: Estado de envío sin adivinar

La pantalla Hoy de la app MUST NOT decir "Al día" hasta haber leído cuántos datos faltan enviar.

#### Scenario: Pantalla cargando
- **WHEN** Hoy todavía no leyó la base local
- **THEN** no muestra la píldora de estado de envío
