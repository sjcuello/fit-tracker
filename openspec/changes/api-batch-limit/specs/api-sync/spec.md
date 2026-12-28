## MODIFIED Requirements

### Requirement: Límite de lotes por usuario

La API MUST rechazar con 429 y `Retry-After` los lotes de un usuario que superen el límite por minuto, sin afectar a otros usuarios. El límite por defecto MUST alcanzar para que un teléfono con una semana de atraso (unos 100 lotes por día) se ponga al día en un solo envío.

#### Scenario: Límite superado
- **WHEN** Alice manda más lotes por minuto que el límite
- **THEN** el excedente recibe 429 `TOO_MANY_ATTEMPTS` con `Retry-After` entre 1 y 60 s, y Bob sigue recibiendo 200

#### Scenario: Una semana de atraso
- **WHEN** el teléfono envía unos 700 lotes seguidos con el límite por defecto
- **THEN** todos reciben 200
