# api-sync Specification

## Purpose
Guardar cada lote del teléfono exactamente una vez.

## Requirements

### Requirement: Ingesta idempotente

El sistema SHALL responder a un lote repetido con el ACK original, y MUST rechazar con 409 el mismo id con otro contenido.

#### Scenario: Respuesta perdida
- **WHEN** el teléfono reenvía un lote ya confirmado
- **THEN** recibe el mismo ACK y no se escribe nada

#### Scenario: Envíos simultáneos
- **WHEN** llegan a la vez lotes con los mismos registros
- **THEN** cada registro se guarda una vez y todos reciben un ACK

### Requirement: Todo o nada

El sistema MUST confirmar un lote solo si guardó todos sus registros.

#### Scenario: Un registro en conflicto
- **WHEN** un lote trae minutos válidos y una noche con la misma revisión pero otro contenido
- **THEN** responde 409, no guarda ningún registro y el lote no figura como recibido

### Requirement: Revisiones

El sistema SHALL reemplazar un dato solo con una revisión mayor.

#### Scenario: Corrección
- **WHEN** llega una noche con una revisión mayor
- **THEN** se reemplazan sus valores y todas sus etapas

#### Scenario: Revisión vieja
- **WHEN** llega una revisión menor a la guardada
- **THEN** el dato no cambia y se cuenta en `duplicateOrOlder`

### Requirement: Propiedad del lote

El sistema MUST aceptar y mostrar solo lotes de pulseras del usuario del token.

#### Scenario: Pulsera ajena
- **WHEN** un usuario envía un lote para la pulsera de otro
- **THEN** responde 404, igual que si no existiera

### Requirement: Tamaño máximo

El sistema SHALL aceptar cuerpos de hasta 512 KiB y responder 413 por encima.

#### Scenario: Un byte de más
- **WHEN** el cuerpo supera el límite por un byte
- **THEN** responde 413 y no guarda nada
