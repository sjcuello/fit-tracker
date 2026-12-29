## MODIFIED Requirements

### Requirement: A pedido y confirmado

La app MUST enviar solo cuando la persona toca Enviar o Actualizar, y MUST confirmar la cuenta antes del primer envío.

#### Scenario: Primer envío cancelado
- **WHEN** la persona cancela la confirmación
- **THEN** no se envía nada y los datos siguen sin dueño

#### Scenario: Actualizar sin conexión con la API
- **WHEN** la lectura termina y la API no responde
- **THEN** lo leído queda en el teléfono y se informa que no se envió
