## ADDED Requirements

### Requirement: Estado de recepción

La API SHALL informar por cada dispositivo propio cuántos lotes recibió, el ACK del último y, por fuente, el último minuto y el fin de la última noche guardados. Lo que nunca llegó MUST quedar ausente, nunca como 0 ni como fecha inventada.

#### Scenario: Pulsera sin lotes
- **WHEN** el dispositivo todavía no subió nada
- **THEN** figura con `batches: 0`, sin `lastBatch` y sin fuentes

#### Scenario: Después de subir
- **WHEN** llegaron lotes con minutos y una noche simulados
- **THEN** `lastBatch` es el ACK del último lote y la fuente `simulator` tiene `lastMinuteAt` y `lastNightEndAt`

#### Scenario: Otro usuario
- **WHEN** Bob pide su estado
- **THEN** no aparece ningún dispositivo de Alice

### Requirement: Límite de lotes por usuario

La API MUST rechazar con 429 y `Retry-After` los lotes de un usuario que superen el límite por minuto, sin afectar a otros usuarios.

#### Scenario: Límite superado
- **WHEN** Alice manda más lotes por minuto que el límite
- **THEN** el excedente recibe 429 `TOO_MANY_ATTEMPTS` con `Retry-After` entre 1 y 60 s, y Bob sigue recibiendo 200
