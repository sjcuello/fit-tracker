# mobile-sync-real Specification

## Purpose
Llevar lo medido por la pulsera a la cuenta de su dueño, y solo a esa.

## Requirements

### Requirement: A pedido y confirmado

La app MUST enviar solo cuando la persona toca Enviar o Actualizar, y MUST confirmar la cuenta antes del primer envío.

#### Scenario: Primer envío cancelado
- **WHEN** la persona cancela la confirmación
- **THEN** no se envía nada y los datos siguen sin dueño

#### Scenario: Actualizar sin conexión con la API
- **WHEN** la lectura termina y la API no responde
- **THEN** lo leído queda en el teléfono y se informa que no se envió

### Requirement: Lo que falta enviar se ve

La pantalla MUST mostrar cuántos minutos y noches faltan enviar, y cuántos datos fueron rechazados.

#### Scenario: Noche con un valor inválido
- **WHEN** una noche no cumple el contrato
- **THEN** el resto se envía y la pantalla informa que un dato no se pudo enviar

### Requirement: Solo cuentas con contraseña

Los datos de la pulsera MUST NOT guardarse en una cuenta sin contraseña.

#### Scenario: Alice en el teléfono
- **WHEN** la sesión es de Alice y se toca Enviar en "Mis datos"
- **THEN** no se usa la red y se informa el motivo

#### Scenario: Pedido directo a la API
- **WHEN** un token de desarrollo envía un lote con datos de la pulsera
- **THEN** la API responde 403 y no guarda nada

### Requirement: Sin mezclar fuentes

El envío MUST cancelarse si la base contiene datos de otra fuente.

#### Scenario: Fila simulada entre las reales
- **WHEN** hay al menos un dato simulado en la base de la pulsera
- **THEN** no se arma ningún lote
