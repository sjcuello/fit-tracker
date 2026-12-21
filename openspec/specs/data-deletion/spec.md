# data-deletion Specification

## Purpose
TBD - created by archiving change data-deletion. Update Purpose after archive.

## Requirements

### Requirement: Borrar solo lo propio

`POST /v1/me/data/delete` MUST borrar, en una sola transacción, los minutos, las noches con sus etapas, los lotes de sincronización y el perfil del actor del token, y nada de otro usuario. La cuenta, las pulseras y el tema MUST quedar.

#### Scenario: Alice borra sus datos
- **WHEN** Alice borra sus datos con la confirmación correcta
- **THEN** su exportación queda sin minutos ni noches, su perfil vuelve a vacío, sus pulseras siguen, y los datos de Bob siguen intactos

#### Scenario: Después de borrar
- **WHEN** el teléfono de Alice envía un lote nuevo
- **THEN** la API lo acepta como cualquier otro

### Requirement: Confirmación explícita

El borrado MUST pedir en el cuerpo la frase exacta `"borrar mis datos"`; sin ella MUST responder 400 sin borrar nada. Sin sesión MUST responder 401.

#### Scenario: Sin confirmación
- **WHEN** el cuerpo no trae la frase exacta
- **THEN** la API responde 400 y no borra nada

### Requirement: Borrar desde la web

La web MUST ofrecer "Borrar mis datos" en el menú de la cuenta, MUST pedir que se escriba la frase antes de enviar y MUST decir cuánto se borró.

#### Scenario: Cancelar
- **WHEN** la persona no escribe la frase
- **THEN** no se envía nada
