# mobile-sync-simulated Specification

## Purpose
Probar la sincronización desde el teléfono sin arriesgar datos de salud.

## Requirements

### Requirement: Solo lo simulado

El envío MUST leer únicamente la base simulada y MUST cancelarse si contiene datos de otra fuente.

#### Scenario: Fila de la pulsera en la base simulada
- **WHEN** hay al menos un dato con otra fuente
- **THEN** no se envía nada y se informa el motivo

### Requirement: Sin pérdidas ni duplicados

El envío SHALL poder interrumpirse en cualquier momento y completarse después.

#### Scenario: App cerrada con un lote en vuelo
- **WHEN** la app se cierra después de que el servidor guardó el lote y antes de la respuesta
- **THEN** al vencer la reserva de 5 minutos se reenvía el mismo lote y no hay duplicados

#### Scenario: Sin conexión
- **WHEN** la API no responde
- **THEN** los datos quedan en el teléfono y la pantalla lo dice

### Requirement: A pedido

La app MUST enviar solo cuando la persona toca Enviar.

#### Scenario: Reintento manual
- **WHEN** un lote espera su reintento y se toca Enviar
- **THEN** se envía sin esperar
