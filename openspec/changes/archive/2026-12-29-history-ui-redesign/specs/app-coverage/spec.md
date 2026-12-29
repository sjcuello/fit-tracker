## MODIFIED Requirements

### Requirement: Día incompleto en Historial

Historial MUST marcar como incompleto un día terminado que tiene FC en menos de 12 de sus horas. La marca MUST ser el texto "FC incompleta" junto al nombre del día, también en lo que lee el lector de pantalla.

El día de hoy MUST NOT marcarse antes de terminar. Un día sin ninguna FC MUST decir "FC sin datos", sin marca.

#### Scenario: Día pasado con pocas horas
- **WHEN** un día pasado tiene FC en 8 de sus 24 horas
- **THEN** su fila dice "FC incompleta" junto al nombre del día, y el lector de pantalla también lo dice

#### Scenario: Día pasado completo
- **WHEN** un día pasado tiene FC en 12 o más horas
- **THEN** su fila no tiene marca

#### Scenario: Hoy
- **WHEN** el día es hoy, con cualquier cantidad de horas con FC
- **THEN** su fila dice "Hoy, en curso", sin marca

#### Scenario: Día sin FC
- **WHEN** un día pasado no tiene ningún minuto con FC
- **THEN** su fila dice "FC sin datos", sin marca de incompleto
